import * as Notifications from 'expo-notifications';
import { AppState, NativeEventEmitter, NativeModules, Platform } from 'react-native';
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
import { getDeviceId, peekDeviceId } from '../services/deviceIdentityService';
import {
  answeredOnAnotherDevice,
  isCallOwner,
  normalizeCallStatus,
  PASSIVE_CALL_STATUS,
} from '../utils/callDeviceOwnership.cjs';
import { AuthContext } from './AuthContext';

export const RealtimeContext = createContext(null);

export const RealtimeProvider = ({ children }) => {
  const { isAuthenticated, user, loading: authLoading } = useContext(AuthContext);
  const socketRef = useRef(null);
  const listenersRef = useRef(new Map());
  const [connected, setConnected] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState(() => new Set());
  const [activeCall, setActiveCall] = useState(null);
  const [deviceId, setDeviceId] = useState(() => peekDeviceId());
  const deviceIdRef = useRef(deviceId);
  // Bumped whenever a call ends or its persisted record changes, so call
  // history surfaces refetch and show the final duration.
  const [callHistoryVersion, setCallHistoryVersion] = useState(0);
  const [lastCallRecord, setLastCallRecord] = useState(null);
  const passiveCallIdsRef = useRef(new Set());
  const activeCallRef = useRef(null);
  activeCallRef.current = activeCall;
  const bumpCallHistory = useCallback((record) => {
    if (record) setLastCallRecord(record);
    setCallHistoryVersion((version) => version + 1);
  }, []);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const listener = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => listener.remove();
  }, []);
  useEffect(() => {
    if (foreground && connected && activeCall?.direction === 'incoming' && activeCall?.status === 'ringing') {
      socketRef.current?.emit('call:alert-presented', { callId: activeCall.callId, deviceId: deviceIdRef.current || undefined });
    }
  }, [foreground, connected, activeCall?.callId, activeCall?.direction, activeCall?.status]);

  const emitWithAck = useCallback(async (eventName, payload = {}) => {
    // Every call-scoped emit identifies this device so the backend can
    // apply first-answer-wins across the user's phones/tablets/web.
    let outgoing = payload;
    if (String(eventName).startsWith('call:') && !payload.deviceId) {
      const id = deviceIdRef.current || await getDeviceId().catch(() => null);
      if (id) {
        deviceIdRef.current = id;
        setDeviceId(id);
        outgoing = { ...payload, deviceId: id };
      }
    }
    return new Promise((resolve, reject) => {
      const socket = socketRef.current;
      if (!socket?.connected) {
        reject(new Error('Realtime connection is not available'));
        return;
      }

      const ackTimer = setTimeout(() => reject(new Error('Realtime action timed out')), 30000);
      socket.emit(eventName, outgoing, (response = {}) => {
        clearTimeout(ackTimer);
        if (response.success === false) {
          const error = new Error(response.message || 'Realtime action failed');
          error.code = response.code;
          reject(error);
          return;
        }
        resolve(response);
      });
    });
  }, []);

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
        if (call.status === 'accepted') {
          // Already answered: only claim it here if this device answered.
          const answeredBy = call.answeredByDeviceId || call.answererDeviceId || call.ownerDeviceId;
          if (answeredBy && deviceIdRef.current && String(answeredBy) !== String(deviceIdRef.current)) {
            passiveCallIdsRef.current.add(String(call.callId));
            pendingAnswer = null;
            return;
          }
        }
        if (call.status === 'ringing') {
          setActiveCall({ ...call, direction: 'incoming' });
          let ackTimer;
          let ack;
          try {
            ack = await Promise.race([
              emitWithAck('call:accept', { callId: call.callId, deviceId: deviceIdRef.current || undefined }),
              new Promise((_, reject) => { ackTimer = setTimeout(() => reject(new Error('Answer timed out')), 8000); }),
            ]);
          } finally { clearTimeout(ackTimer); }
          const ackAnsweredBy = ack?.answeredByDeviceId || ack?.call?.answeredByDeviceId
            || ack?.ownerDeviceId || ack?.call?.ownerDeviceId;
          if (ack?.answeredElsewhere || ack?.passive
            || (ackAnsweredBy && deviceIdRef.current && String(ackAnsweredBy) !== String(deviceIdRef.current))) {
            // Lost the first-answer race from the lock screen: go passive,
            // do not start media on this device.
            passiveCallIdsRef.current.add(String(call.callId));
            setActiveCall((current) => (String(current?.callId) === String(call.callId)
              ? { ...current, status: PASSIVE_CALL_STATUS, passive: true, answeredElsewhere: true }
              : current));
            scheduleCallClear(1800, call.callId);
            pendingAnswer = null;
            return;
          }
        }
        recoveryGeneration++;
        if (!disposed && !terminalCalls.has(chosen.callId)) {
          setActiveCall({
            ...call,
            direction: 'incoming',
            status: 'accepted',
            ownerDeviceId: deviceIdRef.current || undefined,
            answeredByDeviceId: deviceIdRef.current || undefined,
            acceptedAt: call.acceptedAt || call.answeredAt || new Date().toISOString(),
          });
        }
        nativeCalls.dismiss(call.callId);
        pendingAnswer = null;
      } catch { /* Keep a recovered call available for the normal Answer button if connection failed. */ }
      finally { answering = false; }
    };
    // Backup poll only: AppState 'active' and socket 'connect' already call
    // answerFromNotification immediately when a locked answer brings the app
    // forward. The old unconditional 1s poll hit the native bridge every
    // second for the entire signed-in session.
    let answerPolls = 0;
    const retryAnswer = () => {
      if (disposed) return;
      if (AppState.currentState === 'active') void answerFromNotification();
      answerPolls += 1;
      answerTimer = setTimeout(retryAnswer, answerPolls < 30 ? 1000 : 15000);
    };
    if (nativeCalls?.getLockedAnswer && isAuthenticated) retryAnswer();
    const recoverCall = async (callId) => {
      if (!isAuthenticated || !user?.id || disposed) return;
      const generation = recoveryGeneration;
      try {
        const response = await api.get(callId ? '/voice/calls/' + encodeURIComponent(callId) : '/voice/calls/ringing');
        const call = response.data?.data;
        if (disposed || generation !== recoveryGeneration || passiveCallIdsRef.current.has(String(call?.callId)) || call?.status !== 'ringing' || !(Date.parse(call.expiresAt) > Date.now())) return;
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
    const dismissCall = (callId, endNativeCall = false) => {
      if (callId) nativeCalls?.dismiss(callId);
      // iOS: tell CallKit the call is over (answered elsewhere / rejected /
      // missed / ended) or it keeps ringing on this phone. Never on a local
      // accept, where CallKit is the live call UI.
      if (callId && endNativeCall) {
        try { NativeModules.RentalHubVoIP?.reportEnded?.(String(callId), 'answeredElsewhere'); } catch (_error) {}
      }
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
      const localDeviceId = await getDeviceId().catch(() => null);
      if (disposed) return;
      if (localDeviceId) {
        deviceIdRef.current = localDeviceId;
        setDeviceId(localDeviceId);
      }

      const socket = io(API_ORIGIN, {
        auth: { token, callConference: 1, ...(localDeviceId ? { deviceId: localDeviceId } : {}) },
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

      // Presence heartbeat must restart after every reconnect: clearing it
      // on the first disconnect left a reconnected socket with no ping, so
      // the backend could mark this user offline while the app was open.
      let presenceHeartbeat = null;
      const startPresenceHeartbeat = () => {
        if (presenceHeartbeat) return;
        socket.emit('presence:ping', {});
        presenceHeartbeat = setInterval(() => { if (socket.connected) socket.emit('presence:ping', {}); }, 25000);
      };
      const stopPresenceHeartbeat = () => {
        if (presenceHeartbeat) clearInterval(presenceHeartbeat);
        presenceHeartbeat = null;
      };
      socket.on('connect', () => {
        if (!disposed) { setConnected(true); setOnlineUserIds((cur)=>{const n=new Set(cur); n.add(String(user.id)); return n;}); startPresenceHeartbeat(); void recoverCall(); void answerFromNotification(); }
      });
      socket.on('disconnect', () => {
        stopPresenceHeartbeat();
        if (!disposed) { setConnected(false); setOnlineUserIds(new Set()); }
      });
      socket.on('connect_error', () => {
        if (!disposed) setConnected(false);
      });
      socket.on('presence:state', ({ users = [] } = {}) => {
        if (disposed) return;
        const ids = new Set(users.map((item) => String(item.id)));
        ids.add(String(user.id)); // server list may exclude self
        setOnlineUserIds(ids);
      });
      socket.on('presence:online', ({ user: onlineUser } = {}) => {
        if (!onlineUser?.id || disposed) return;
        // No-op guard: a fresh Set on every event re-rendered every
        // realtime consumer even when presence did not change.
        setOnlineUserIds((current) => {
          if (current.has(String(onlineUser.id))) return current;
          const next = new Set(current);
          next.add(String(onlineUser.id));
          return next;
        });
      });
      socket.on('presence:offline', ({ userId } = {}) => {
        if (!userId || disposed) return;
        setOnlineUserIds((current) => {
          if (!current.has(String(userId))) return current;
          const next = new Set(current);
          next.delete(String(userId));
          return next;
        });
      });
      socket.on('call:incoming', (call = {}) => {
        if (disposed || (call.roomInvite && !(Date.parse(call.expiresAt) > Date.now()))) return;
        // Ring only on the device the backend targeted (when it targets one)
        // and never re-ring a call another device already answered.
        const targetDeviceId = call.targetDeviceId;
        if (targetDeviceId && localDeviceId && String(targetDeviceId) !== String(localDeviceId)
          && normalizeCallStatus(call.status) !== 'accepted') return;
        if (call.callId && passiveCallIdsRef.current.has(String(call.callId))) return;
        setActiveCall(current => call.roomInvite && (current?.status === 'accepted'
          || (current?.roomInvite && current.callId === call.callId && current.expiresAt === call.expiresAt))
          ? current : { ...call, direction: 'incoming', status: normalizeCallStatus(call.status) || 'ringing' });
      });
      socket.on('call:outgoing', (call = {}) => {
        if (disposed) return;
        // Another device of mine placed this call: do not mirror it here.
        const callerDeviceId = call.callerDeviceId || call.initiatorDeviceId;
        if (callerDeviceId && localDeviceId && String(callerDeviceId) !== String(localDeviceId)) return;
        setActiveCall({ ...call, direction: 'outgoing', status: normalizeCallStatus(call.status) || 'ringing' });
      });
      socket.on('call:alert-presented', ({ callId } = {}) => {
        if (!disposed) setActiveCall(current => current?.callId === callId && current.direction === 'outgoing' && current.status === 'ringing'
          ? { ...current, receiverAlerted: true } : current);
      });
      const goPassive = (call = {}) => {
        // First answer wins: stop ringing here, run no media, and ignore
        // later signals for this call (see emitCallSignal / overlay guards).
        if (call.callId) passiveCallIdsRef.current.add(String(call.callId));
        recoveryGeneration++;
        dismissCall(call.callId, true);
        if (!disposed) {
          setActiveCall((current) => (current?.callId && String(current.callId) !== String(call.callId)
            ? current
            : {
              ...(current || {}),
              ...call,
              direction: current?.direction || call.direction || 'incoming',
              status: PASSIVE_CALL_STATUS,
              passive: true,
              answeredElsewhere: true,
            }));
        }
        scheduleCallClear(1800, call.callId);
        bumpCallHistory(call.record || call);
      };
      socket.on('call:answered-elsewhere', (call = {}) => {
        if (disposed) return;
        const answeredBy = call.answeredByDeviceId || call.answererDeviceId || call.ownerDeviceId;
        if (answeredBy && localDeviceId && String(answeredBy) === String(localDeviceId)) return;
        if (activeCallRef.current?.direction === 'outgoing'
          && String(activeCallRef.current?.callId) === String(call.callId)) return;
        goPassive(call);
      });
      socket.on('call:accepted', (call = {}) => {
        if (answeredOnAnotherDevice(activeCallRef.current, call, localDeviceId)) {
          goPassive(call);
          return;
        }
        recoveryGeneration++;
        dismissCall(call.callId);
        if (!disposed) {
          setActiveCall((current) => (current?.callId && call.callId
            && String(current.callId) !== String(call.callId) ? current : {
            ...(current || {}),
            ...call,
            direction: current?.direction || call.direction,
            status: 'accepted',
            acceptedAt: call.acceptedAt || call.answeredAt || call.connectedAt
              || current?.acceptedAt || new Date().toISOString(),
          }));
        }
      });
      socket.on('call:record-updated', (payload = {}) => {
        if (disposed) return;
        const record = payload.record || payload.call || payload;
        bumpCallHistory(record);
        if (record?.callId || record?.id) {
          setActiveCall((current) => {
            if (!current || String(current.callId) !== String(record.callId || record.id)) return current;
            const status = normalizeCallStatus(record.status);
            return {
              ...current,
              ...(record.durationSeconds != null ? { durationSeconds: record.durationSeconds } : {}),
              ...(record.duration_seconds != null ? { duration_seconds: record.duration_seconds } : {}),
              ...(status && ['ended', 'rejected', 'missed'].includes(status) ? { status } : {}),
            };
          });
        }
      });
      socket.on('call:rejected', (call = {}) => {
        terminalCalls.add(call.callId);
        recoveryGeneration++;
        dismissCall(call.callId, true);
        if (!disposed) setActiveCall((current) => (current?.callId && call.callId
          && String(current.callId) !== String(call.callId) ? current
          : { ...(current || {}), ...call, direction: current?.direction || call.direction, status: 'rejected' }));
        scheduleCallClear(1800, call.callId);
        bumpCallHistory(call.record || call);
      });
      socket.on('call:missed', (call = {}) => {
        terminalCalls.add(call.callId);
        recoveryGeneration++;
        dismissCall(call.callId, true);
        if (!disposed) setActiveCall((current) => (current?.callId && call.callId
          && String(current.callId) !== String(call.callId) ? current
          : { ...(current || {}), ...call, direction: current?.direction || call.direction, status: 'missed' }));
        scheduleCallClear(1800, call.callId);
        bumpCallHistory(call.record || call);
      });
      socket.on('call:ended', (call = {}) => {
        terminalCalls.add(call.callId);
        recoveryGeneration++;
        dismissCall(call.callId, true);
        if (!disposed) setActiveCall(current => current?.callId && current.callId !== call.callId
          ? current : { ...(current || {}), ...call, status: 'ended' });
        scheduleCallClear(1200, call.callId);
        bumpCallHistory(call.record || call);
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
            status: current?.passive ? current.status : (normalizeCallStatus(room.status) || current?.status || 'accepted'),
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
  }, [isAuthenticated, user?.id, authLoading, emitWithAck, bumpCallHistory]);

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

  const emitCallSignal = useCallback((eventName, payload = {}) => {
    // A passive (answered-elsewhere) device must not inject media signals.
    const callId = payload?.callId;
    if (callId && passiveCallIdsRef.current.has(String(callId))
      && /^call:(signal|conference)/.test(String(eventName))) {
      return Promise.resolve({ success: false, passive: true, message: 'Call answered on another device' });
    }
    return emitWithAck(eventName, payload);
  }, [emitWithAck]);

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
      deviceId: deviceIdRef.current || await getDeviceId().catch(() => undefined),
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
        ownerDeviceId: response.call.ownerDeviceId || response.call.callerDeviceId || deviceIdRef.current || undefined,
        callerDeviceId: response.call.callerDeviceId || deviceIdRef.current || undefined,
        receiverAlerted: response.call.receiverAlerted === true || (current?.callId === response.call.callId && current.receiverAlerted === true),
      }));
    }
    return response;
  }, [emitWithAck]);

  const inviteSupportCall = useCallback(async () => {
    const response = await emitWithAck('call:support', {
      deviceId: deviceIdRef.current || await getDeviceId().catch(() => undefined),
    });
    if (response?.call) {
      setActiveCall(current => current?.callId === response.call.callId && current.status !== 'ringing' ? current : ({
        ...response.call,
        callType: 'audio',
        direction: 'outgoing',
        ownerDeviceId: response.call.ownerDeviceId || response.call.callerDeviceId || deviceIdRef.current || undefined,
        callerDeviceId: response.call.callerDeviceId || deviceIdRef.current || undefined,
        receiverAlerted: response.call.receiverAlerted === true || (current?.callId === response.call.callId && current.receiverAlerted === true),
      }));
    }
    return response;
  }, [emitWithAck]);

  const acceptCall = useCallback(async (callId) => {
    const localDeviceId = deviceIdRef.current || await getDeviceId().catch(() => null);
    if (localDeviceId) deviceIdRef.current = localDeviceId;
    const response = await emitWithAck('call:accept', { callId, deviceId: localDeviceId || undefined });
    const answeredBy = response?.answeredByDeviceId || response?.call?.answeredByDeviceId
      || response?.ownerDeviceId || response?.call?.ownerDeviceId;
    if ((response?.answeredElsewhere || response?.passive)
      || (answeredBy && localDeviceId && String(answeredBy) !== String(localDeviceId))) {
      // Lost the first-answer race: go passive instead of starting media.
      passiveCallIdsRef.current.add(String(callId));
      setActiveCall((current) => ({
        ...(current || {}),
        ...(response?.call || {}),
        callId,
        status: PASSIVE_CALL_STATUS,
        passive: true,
        answeredElsewhere: true,
      }));
      bumpCallHistory(response?.record || response?.call || { callId });
      setTimeout(() => setActiveCall((current) => (
        String(current?.callId) === String(callId) && current?.passive ? null : current
      )), 1800);
      return response;
    }
    setActiveCall((current) => ({
      ...(current || {}),
      ...(response?.call || {}),
      callId,
      status: 'accepted',
      ownerDeviceId: answeredBy || localDeviceId || undefined,
      answeredByDeviceId: answeredBy || localDeviceId || undefined,
      acceptedAt: response?.call?.acceptedAt || response?.acceptedAt
        || current?.acceptedAt || new Date().toISOString(),
    }));
    return response;
  }, [emitWithAck, bumpCallHistory]);

  const rejectCall = useCallback(async (callId, message) => {
    const response = await emitWithAck('call:reject', { callId, deviceId: deviceIdRef.current || undefined, ...(message ? { message: String(message).slice(0, 200) } : {}) });
    setActiveCall((current) => (String(current?.callId) === String(callId) ? null : current));
    bumpCallHistory(response?.record || response?.call || { callId });
    return response;
  }, [emitWithAck, bumpCallHistory]);

  const endCall = useCallback(async (callId) => {
    const response = await emitWithAck('call:end', { callId, deviceId: deviceIdRef.current || undefined });
    setActiveCall((current) => (String(current?.callId) === String(callId) ? null : current));
    // Refresh history now; call:record-updated bumps again once the final
    // duration is persisted, so the record shows the talk time.
    bumpCallHistory(response?.record || response?.call || { callId });
    return response;
  }, [emitWithAck, bumpCallHistory]);

  const joinCallRoom = useCallback(async ({ callId, role = 'participant' } = {}) => {
    const response = await emitWithAck('call:room:join', { ...{ callId, role }, deviceId: deviceIdRef.current || undefined });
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
    const response = await emitWithAck('call:room:add-participant', { ...{ callId, userId, role }, deviceId: deviceIdRef.current || undefined });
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
    const response = await emitWithAck('call:room:remove-participant', { ...{ callId, userId }, deviceId: deviceIdRef.current || undefined });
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
    const response = await emitWithAck('call:room:transfer-host', { ...{ callId, userId }, deviceId: deviceIdRef.current || undefined });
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
    const response = await emitWithAck('call:room:leave', { ...{ callId }, deviceId: deviceIdRef.current || undefined });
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

  // iOS CallKit answer/end must drive the same backend accept/reject/end as
  // the in-app buttons. The native module emitted these events with no JS
  // listener, so answering or ending from the CallKit UI did nothing.
  useEffect(() => {
    if (Platform.OS !== 'ios' || !NativeModules.RentalHubVoIP) return undefined;
    const emitter = new NativeEventEmitter(NativeModules.RentalHubVoIP);
    const answered = emitter.addListener('RentalHubCallAnswered', (data = {}) => {
      const callId = data.callId || activeCallRef.current?.callId;
      if (!callId) return;
      void acceptCall(callId).catch(() => {});
    });
    const ended = emitter.addListener('RentalHubCallEnded', (data = {}) => {
      const call = activeCallRef.current;
      const callId = data.callId || call?.callId;
      if (!callId || (call?.callId && String(call.callId) !== String(callId))) return;
      if (call?.status === 'ringing' && call?.direction === 'incoming') {
        void rejectCall(callId).catch(() => {});
      } else if (call) {
        void endCall(callId).catch(() => {});
      }
    });
    return () => { answered.remove(); ended.remove(); };
  }, [acceptCall, rejectCall, endCall]);

  const value = useMemo(
    () => ({
      checkPresence,
      acceptCall,
      activeCall,
      callHistoryVersion,
      deviceId,
      isActiveCallOwner: isCallOwner(activeCall, deviceId),
      lastCallRecord,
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
      callHistoryVersion,
      deviceId,
      lastCallRecord,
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
