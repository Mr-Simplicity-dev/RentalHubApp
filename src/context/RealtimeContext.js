import * as Notifications from 'expo-notifications';
import { AppState, NativeModules } from 'react-native';
import api from '../services/api';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { io } from 'socket.io-client';
import { API_ORIGIN } from '../services/api';
import { storageService } from '../services/storageService';
import { AuthContext } from './AuthContext';

export const RealtimeContext = createContext(null);

export const RealtimeProvider = ({ children }) => {
  const { isAuthenticated, user, loading: authLoading } = useContext(AuthContext);
  const socketRef = useRef(null);
  const listenersRef = useRef(new Map());
  const [connected, setConnected] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState(() => new Set());
  const [activeCall, setActiveCall] = useState(null);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const listener = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => listener.remove();
  }, []);
  useEffect(() => {
    if (foreground && connected && activeCall?.direction === 'incoming' && activeCall?.status === 'ringing') {
      socketRef.current?.emit('call:alert-presented', { callId: activeCall.callId });
    }
  }, [foreground, connected, activeCall?.callId, activeCall?.direction, activeCall?.status]);

  const emitWithAck = useCallback((eventName, payload = {}) =>
    new Promise((resolve, reject) => {
      const socket = socketRef.current;
      if (!socket?.connected) {
        reject(new Error('Realtime connection is not available'));
        return;
      }

      socket.emit(eventName, payload, (response = {}) => {
        if (response.success === false) {
          const error = new Error(response.message || 'Realtime action failed');
          error.code = response.code;
          reject(error);
          return;
        }
        resolve(response);
      });
    }), []);

  useEffect(() => {
    if (authLoading) return;
    let disposed = false;
    let recoveryGeneration = 0;
    let answering = false;
    let pendingAnswer = null;
    let answerTimer = null;
    const terminalCalls = new Set();
    const nativeCalls = NativeModules.RentalHubIncomingCalls;
    nativeCalls?.configure(isAuthenticated && user?.id ? String(user.id) : '', AppState.currentState === 'active');
    const answerFromNotification = async () => {
      if (!isAuthenticated || !user?.id || disposed || answering || !socketRef.current?.connected || !nativeCalls) return;
      answering = true;
      try {
        const raw = pendingAnswer ? null : await nativeCalls.consumeAnswer();
        if (raw) pendingAnswer = JSON.parse(raw);
        const chosen = pendingAnswer;
        if (!chosen || disposed) return;
        if (terminalCalls.has(chosen.callId)) { pendingAnswer = null; return; }
        if (String(chosen.receiverId) !== String(user.id) || !(Date.parse(chosen.expiresAt) > Date.now())) { pendingAnswer = null; return; }
        const response = await api.get('/voice/calls/' + encodeURIComponent(chosen.callId));
        const call = response.data?.data;
        if (disposed || terminalCalls.has(chosen.callId)) { pendingAnswer = null; return; }
        if (!['ringing', 'accepted'].includes(call?.status) || String(call.receiver?.id) !== String(user.id) || (call.status === 'ringing' && !(Date.parse(call.expiresAt) > Date.now()))) { pendingAnswer = null; return; }
        if (call.status === 'ringing') {
          setActiveCall({ ...call, direction: 'incoming' });
          let ackTimer;
          try {
            await Promise.race([
              emitWithAck('call:accept', { callId: call.callId }),
              new Promise((_, reject) => { ackTimer = setTimeout(() => reject(new Error('Answer timed out')), 8000); }),
            ]);
          } finally { clearTimeout(ackTimer); }
        }
        recoveryGeneration++;
        if (!disposed && !terminalCalls.has(chosen.callId)) setActiveCall({ ...call, direction: 'incoming', status: 'accepted' });
        nativeCalls.dismiss(call.callId);
        pendingAnswer = null;
      } catch { /* Keep a recovered call available for the normal Answer button if connection failed. */ }
      finally { answering = false; }
    };
    const retryAnswer = () => {
      if (disposed) return;
      void answerFromNotification();
      answerTimer = setTimeout(retryAnswer, 1000);
    };
    if (nativeCalls?.getLockedAnswer && isAuthenticated) retryAnswer();
    const recoverCall = async (callId) => {
      if (!isAuthenticated || !user?.id || disposed) return;
      const generation = recoveryGeneration;
      try {
        const response = await api.get(callId ? '/voice/calls/' + encodeURIComponent(callId) : '/voice/calls/ringing');
        const call = response.data?.data;
        if (disposed || generation !== recoveryGeneration || call?.status !== 'ringing' || !(Date.parse(call.expiresAt) > Date.now())) return;
        setActiveCall(current => current?.status === 'accepted' ? current : { ...call, direction: 'incoming' });
      } catch { /* Expired, ended and unauthorized calls are not reopened. */ }
    };
    const onPush = notification => {
      const data = notification?.request?.content?.data || {};
      if (data.type === 'incoming_call' && Date.parse(data.expiresAt) > Date.now()) void recoverCall(data.callId);
    };
    const receivedPush = Notifications.addNotificationReceivedListener(onPush);
    const respondedPush = Notifications.addNotificationResponseReceivedListener(response => onPush(response.notification));
    const appState = AppState.addEventListener('change', state => {
      nativeCalls?.setForeground(state === 'active');
      if (state === 'active') {
        socketRef.current?.emit('call:conference:recover');
        void recoverCall();
        void answerFromNotification();
      }
    });
    const dismissCall = callId => {
      if (callId) nativeCalls?.dismiss(callId);
      void Notifications.getPresentedNotificationsAsync().then(list => Promise.all(list.filter(item => item.request.content.data?.callId === callId).map(item => Notifications.dismissNotificationAsync(item.request.identifier)))).catch(() => {});
    };
    const pendingCallTimers = new Set();

    const disconnect = () => {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setConnected(false);
      setOnlineUserIds(new Set());
    };

    // Rejected/missed/ended events fade the call overlay out after a short
    // delay. Those timers must be tracked so a logout or provider unmount
    // cannot leave a stale full-screen call Modal mounted over the app.
    const scheduleCallClear = (delayMs, callId) => {
      const timer = setTimeout(() => {
        pendingCallTimers.delete(timer);
        if (!disposed) setActiveCall(current => current?.callId === callId ? null : current);
      }, delayMs);
      pendingCallTimers.add(timer);
    };

    const connect = async () => {
      if (!isAuthenticated || !user?.id) {
        disconnect();
        pendingCallTimers.forEach((timer) => clearTimeout(timer));
        pendingCallTimers.clear();
        setActiveCall(null);
        return;
      }

      const token = await storageService.getToken();
      if (!token || disposed) return;

      const socket = io(API_ORIGIN, {
        auth: { token, callConference: 1 },
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 800,
        reconnectionDelayMax: 5000,
        timeout: 12000,
        transports: ['websocket'],
      });
      socketRef.current = socket;
      listenersRef.current.forEach((handlers, eventName) => {
        handlers.forEach((handler) => socket.on(eventName, handler));
      });

      socket.on('connect', () => {
        if (!disposed) { setConnected(true); void recoverCall(); void answerFromNotification(); }
      });
      socket.on('disconnect', () => {
        if (!disposed) setConnected(false);
      });
      socket.on('connect_error', () => {
        if (!disposed) setConnected(false);
      });
      socket.on('presence:state', ({ users = [] } = {}) => {
        if (disposed) return;
        setOnlineUserIds(new Set(users.map((item) => String(item.id))));
      });
      socket.on('presence:online', ({ user: onlineUser } = {}) => {
        if (!onlineUser?.id || disposed) return;
        setOnlineUserIds((current) => {
          const next = new Set(current);
          next.add(String(onlineUser.id));
          return next;
        });
      });
      socket.on('presence:offline', ({ userId } = {}) => {
        if (!userId || disposed) return;
        setOnlineUserIds((current) => {
          const next = new Set(current);
          next.delete(String(userId));
          return next;
        });
      });
      socket.on('call:incoming', (call = {}) => {
        if (disposed || (call.roomInvite && Number(call.expiresAt) <= Date.now())) return;
        setActiveCall(current => call.roomInvite && (current?.status === 'accepted'
          || (current?.roomInvite && current.callId === call.callId && current.expiresAt === call.expiresAt))
          ? current : { ...call, direction: 'incoming' });
      });
      socket.on('call:outgoing', (call = {}) => {
        if (!disposed) setActiveCall({ ...call, direction: 'outgoing' });
      });
      socket.on('call:alert-presented', ({ callId } = {}) => {
        if (!disposed) setActiveCall(current => current?.callId === callId && current.direction === 'outgoing' && current.status === 'ringing'
          ? { ...current, receiverAlerted: true } : current);
      });
      socket.on('call:accepted', (call = {}) => {
        recoveryGeneration++;
        dismissCall(call.callId);
        if (!disposed) setActiveCall((current) => ({ ...(current || {}), ...call, status: 'accepted' }));
      });
      socket.on('call:rejected', (call = {}) => {
        terminalCalls.add(call.callId);
        recoveryGeneration++;
        dismissCall(call.callId);
        if (!disposed) setActiveCall((current) => ({ ...(current || {}), ...call, status: 'rejected' }));
        scheduleCallClear(1800, call.callId);
      });
      socket.on('call:missed', (call = {}) => {
        terminalCalls.add(call.callId);
        recoveryGeneration++;
        dismissCall(call.callId);
        if (!disposed) setActiveCall((current) => ({ ...(current || {}), ...call, status: 'missed' }));
        scheduleCallClear(1800, call.callId);
      });
      socket.on('call:ended', (call = {}) => {
        terminalCalls.add(call.callId);
        recoveryGeneration++;
        dismissCall(call.callId);
        if (!disposed) setActiveCall(current => current?.callId && current.callId !== call.callId
          ? current : { ...(current || {}), ...call, status: 'ended' });
        scheduleCallClear(1200, call.callId);
      });
      socket.on('call:conference:invite-expired', ({ callId, expiresAt } = {}) => {
        if (!disposed) setActiveCall(current => current?.roomInvite && current.status === 'ringing'
          && current.callId === callId && (!expiresAt || current.expiresAt === expiresAt) ? null : current);
      });
      socket.on('call:conference:state', (room = {}) => {
        if (!disposed) setActiveCall(current => current?.callId === room.callId && current.status === 'accepted'
          ? { ...current, participants: room.people } : current);
      });
      socket.on('call:room:updated', (room = {}) => {
        if (!disposed) {
          setActiveCall((current) => ({
            ...(current || {}),
            ...room,
            callId: room.callId || current?.callId,
            status: room.status || current?.status || 'accepted',
            participants: room.participants || current?.participants || [],
            callType: room.callType || current?.callType,
            propertyId: room.propertyId ?? current?.propertyId,
            propertyTitle: room.propertyTitle ?? current?.propertyTitle,
            hostUserId: room.hostUserId ?? current?.hostUserId ?? current?.caller?.id ?? current?.receiver?.id,
          }));
        }
      });
    };

    void connect();
    return () => {
      disposed = true;
      clearTimeout(answerTimer);
      nativeCalls?.setForeground(false);
      receivedPush.remove();
      respondedPush.remove();
      appState.remove();
      pendingCallTimers.forEach((timer) => clearTimeout(timer));
      pendingCallTimers.clear();
      disconnect();
    };
  }, [isAuthenticated, user?.id, authLoading, emitWithAck]);

  const subscribe = useCallback((eventName, handler) => {
    if (!eventName || typeof handler !== 'function') return () => {};
    const handlers = listenersRef.current.get(eventName) || new Set();
    handlers.add(handler);
    listenersRef.current.set(eventName, handlers);
    socketRef.current?.on(eventName, handler);

    return () => {
      socketRef.current?.off(eventName, handler);
      const currentHandlers = listenersRef.current.get(eventName);
      currentHandlers?.delete(handler);
      if (!currentHandlers?.size) listenersRef.current.delete(eventName);
    };
  }, []);

  const emitTyping = useCallback((receiverId, isTyping) => {
    socketRef.current?.emit('message:typing', {
      receiverId: Number(receiverId),
      isTyping: Boolean(isTyping),
    });
  }, []);

  const emitCallSignal = useCallback((eventName, payload = {}) =>
    emitWithAck(eventName, payload), [emitWithAck]);

  const checkPresence = useCallback((userIds = []) => {
    const socket = socketRef.current;
    if (!socket?.connected || !userIds.length) return;
    socket.emit('presence:check', { userIds }, (response = {}) => {
      if (!response.success || !response.statuses) return;
      setOnlineUserIds((current) => {
        const next = new Set(current);
        Object.entries(response.statuses).forEach(([userId, isOnline]) => {
          if (isOnline) next.add(String(userId));
          else next.delete(String(userId));
        });
        return next;
      });
    });
  }, []);

  const inviteCall = useCallback(async ({
    receiverId,
    disputeId,
    callType = 'audio',
    propertyId,
    propertyTitle,
  }) => {
    const response = await emitWithAck('call:invite', {
      receiverId,
      ...(disputeId?{disputeId}:{}),
      callType,
      propertyId,
      propertyTitle,
    });
    if (response?.call) {
      setActiveCall(current => current?.callId === response.call.callId && current.status !== 'ringing' ? current : ({
        ...response.call,
        callType,
        ...(disputeId?{disputeId}:{}),
        propertyId:propertyId??response.call.propertyId,
        propertyTitle:propertyTitle||response.call.propertyTitle,
        direction: 'outgoing',
        receiverAlerted: response.call.receiverAlerted === true || (current?.callId === response.call.callId && current.receiverAlerted === true),
      }));
    }
    return response;
  }, [emitWithAck]);

  const inviteSupportCall = useCallback(async () => {
    const response = await emitWithAck('call:support', {});
    if (response?.call) {
      setActiveCall(current => current?.callId === response.call.callId && current.status !== 'ringing' ? current : ({
        ...response.call,
        callType: 'audio',
        direction: 'outgoing',
        receiverAlerted: response.call.receiverAlerted === true || (current?.callId === response.call.callId && current.receiverAlerted === true),
      }));
    }
    return response;
  }, [emitWithAck]);

  const acceptCall = useCallback(async (callId) => {
    const response = await emitWithAck('call:accept', { callId });
    setActiveCall((current) => ({ ...(current || {}), callId, status: 'accepted' }));
    return response;
  }, [emitWithAck]);

  const rejectCall = useCallback(async (callId, message) => {
    const response = await emitWithAck('call:reject', { callId, ...(message ? { message: String(message).slice(0, 200) } : {}) });
    setActiveCall(null);
    return response;
  }, [emitWithAck]);

  const endCall = useCallback(async (callId) => {
    const response = await emitWithAck('call:end', { callId });
    setActiveCall(null);
    return response;
  }, [emitWithAck]);

  const joinCallRoom = useCallback(async ({ callId, role = 'participant' } = {}) => {
    const response = await emitWithAck('call:room:join', { callId, role });
    if (response?.participants) {
      setActiveCall((current) => ({
        ...(current || {}),
        callId,
        participants: response.participants,
      }));
    }
    return response;
  }, [emitWithAck]);

  const addCallParticipant = useCallback(async ({ callId, userId, role = 'participant' } = {}) => {
    const response = await emitWithAck('call:room:add-participant', { callId, userId, role });
    if (response?.participants) {
      setActiveCall((current) => ({
        ...(current || {}),
        callId,
        participants: response.participants,
      }));
    }
    return response;
  }, [emitWithAck]);

  const removeCallParticipant = useCallback(async ({ callId, userId } = {}) => {
    const response = await emitWithAck('call:room:remove-participant', { callId, userId });
    if (response?.participants) {
      setActiveCall((current) => ({
        ...(current || {}),
        callId,
        participants: response.participants,
      }));
    }
    return response;
  }, [emitWithAck]);

  const transferCallHost = useCallback(async ({ callId, userId } = {}) => {
    const response = await emitWithAck('call:room:transfer-host', { callId, userId });
    if (response?.participants) {
      setActiveCall((current) => ({
        ...(current || {}),
        callId,
        participants: response.participants,
        hostUserId: response.hostUserId ?? userId,
      }));
    }
    return response;
  }, [emitWithAck]);

  const leaveCallRoom = useCallback(async ({ callId } = {}) => {
    const response = await emitWithAck('call:room:leave', { callId });
    if (response?.participants) {
      setActiveCall((current) => ({
        ...(current || {}),
        callId,
        participants: response.participants,
      }));
    }
    return response;
  }, [emitWithAck]);

  const clearCall = useCallback(() => {
    setActiveCall(null);
  }, []);

  const value = useMemo(
    () => ({
      checkPresence,
      acceptCall,
      activeCall,
      addCallParticipant,
      clearCall,
      connected,
      endCall,
      emitCallSignal,
      emitTyping,
      inviteCall,
      inviteSupportCall,
      isUserOnline: (userId) => onlineUserIds.has(String(userId)),
      joinCallRoom,
      leaveCallRoom,
      rejectCall,
      removeCallParticipant,
      subscribe,
      transferCallHost,
    }),
    [
      acceptCall,
      activeCall,
      addCallParticipant,
      checkPresence,
      clearCall,
      connected,
      endCall,
      emitCallSignal,
      emitTyping,
      inviteCall,
      inviteSupportCall,
      joinCallRoom,
      leaveCallRoom,
      onlineUserIds,
      rejectCall,
      removeCallParticipant,
      subscribe,
      transferCallHost,
    ]
  );

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
};

export const useRealtime = () => {
  const value = useContext(RealtimeContext);
  if (!value) {
    throw new Error('useRealtime must be used inside RealtimeProvider');
  }
  return value;
};
