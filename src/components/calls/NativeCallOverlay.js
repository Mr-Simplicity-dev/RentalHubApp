import CallParticipantPicker from './CallParticipantPicker';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Modal,
  NativeModules,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import useCallSounds from '../../hooks/useCallSounds';
import { translateUi as ui } from '../../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../../i18n/useInterfaceLanguage';
import TextInput from '../common/AppTextInput';
import AppText from '../common/AppText';
import UserAvatar from '../common/UserAvatar';
import BrandLogoMark from '../brand/BrandLogoMark';
import SharedScreenViewer from './SharedScreenViewer';
import { createNativeCallMedia } from '../../services/nativeCallMediaService';
import { createConferencePeers, conferencePeerIds } from '../../utils/callConferencePeers.cjs';
import {
  callConnectedAtMs,
  callRecordDurationSeconds,
  isCallOwner,
  isConnectedCallStatus,
  isPassiveCall,
} from '../../utils/callDeviceOwnership.cjs';
import { AUDIO_ROUTE_EVENT, setVideoScreenAwake, subscribeAudioRouteChanges, watchCallInterruptions } from '../../services/nativeAudioRouteService';
import { clampPipPosition, gridColumns, groupTiles, isTapGesture, shouldKeepScreenAwake, snapPipPosition } from '../../utils/callVideoLayout.cjs';
import { useRealtime } from '../../context/RealtimeContext';
import { AuthContext } from '../../context/AuthContext';
import { voiceMonitorService } from '../../services/voiceMonitorService';
import { colors, radius, shadows, typography, typeScale } from '../../theme';

let RTCView = null;
let CallPeer = null;
let CallStream = null;
let ScreenCapturePickerView = null;
try {
  const WebRTC = require('react-native-webrtc');
  RTCView = WebRTC.RTCView;
  CallPeer = WebRTC.RTCPeerConnection;
  CallStream = WebRTC.MediaStream;
  ScreenCapturePickerView = WebRTC.ScreenCapturePickerView;
} catch (_error) {
  // WebRTC native code is optional at module load so the UI can explain call failures.
}

const ENDED_STATUSES = ['rejected', 'missed', 'ended', 'answered_elsewhere'];

const callTitle = (call = {}) => {
  if (call.isSupport) return ui('Support call');
  if (call.callType === 'virtual_tour') return ui('Virtual property tour');
  if (call.callType === 'video') return ui('Video call');
  return ui('Audio call');
};

const otherParty = (call = {}) => call?.direction === 'incoming' ? call?.caller || {} : call?.receiver || {};

const otherPartyName = (call = {}) => {
  const party = otherParty(call);
  return party.call_display_name || party.full_name || party.name || ui('Amana RentalHub user');
};

const otherPartyDetails = (call = {}) => {
  const party = otherParty(call);
  return party.call_display_detail || party.position_label || party.role_label || '';
};

const otherPartyAvatar = (call = {}, size = 84, surface = 'light') => {
  const party = otherParty(call);
  return party.call_display_kind === 'brand'
    ? <BrandLogoMark size={size} surface={surface} />
    : <UserAvatar user={party} size={size} />;
};

const normalizeParticipants = (call = {}) => {
  if (!call) return [];

  const rawParticipants = Array.isArray(call?.participants)
    ? call.participants
    : Array.isArray(call?.supportParticipants)
      ? call.supportParticipants
      : [];

  if (rawParticipants.length) {
    return rawParticipants.slice(0, 5).map((participant, index) => ({
      id: participant?.id || participant?.userId || participant?.callId || `${participant?.name || 'participant'}-${index}`,
      name: participant?.name || participant?.full_name || participant?.displayName || participant?.role || ui('Agent {value0}', { value0: index + 1 }),
      role: participant?.role || (index === 0 ? 'speaker' : 'listener'),
      status: participant?.status || (index === 0 ? 'connected' : 'listening'),
    }));
  }

  return [{
    id: call?.callId || 'primary-call',
    name: otherPartyName(call),
    role: call?.direction === 'incoming' ? 'caller' : 'guest',
    status: 'connected',
  }];
};

const participantRoleLabel = (role) => {
  if (role === 'speaker' || role === 'Speaker') return ui('Main speaker');
  if (role === 'listener' || role === 'Listener') return ui('Listener');
  if (role === 'caller' || role === 'Caller') return ui('Caller');
  if (role === 'guest' || role === 'Guest') return ui('Guest');
  return role || ui('Participant');
};

const participantStatusLabel = (status) => {
  if (status === 'connected' || status === 'Connected') return ui('Connected');
  if (status === 'listening' || status === 'Listening') return ui('Listening');
  return status || ui('Connected');
};

const routeLabel = (route) => {
  if (route === 'speaker') return ui('Speaker');
  if (route === 'earpiece') return ui('Earpiece');
  if (route === 'bluetooth') return ui('Bluetooth');
  if (route === 'wired') return ui('Wired audio');
  return ui('Unknown route');
};

const getParticipantInitials = (participant = {}) => {
  const label = String(participant.name || 'A').trim();
  if (!label) return 'A';
  return label
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'A';
};

const getStreamUrl = (stream) => {
  if (!stream) return null;
  if (typeof stream.toURL === 'function') return stream.toURL();
  return stream._reactTag || null;
};

const NativeCallOverlay = ({ lockedOnly = false } = {}) => {
  useInterfaceLanguage();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const compact = width < 370 || height < 680;
  const {
    acceptCall,
    activeCall,
    addCallParticipant,
    callHistoryVersion,
    clearCall,
    deviceId,
    emitCallSignal,
    endCall,
    rejectCall,
    removeCallParticipant,
    subscribe,
    transferCallHost,
  } = useRealtime();
  useCallSounds(activeCall);
  const { user } = React.useContext(AuthContext);

  const pickerRef = useRef(null);
  const activeCallRef = useRef(activeCall);
  const emitSignalRef = useRef(emitCallSignal);
  const endCallRef = useRef(endCall);
  const shareTimeoutRef = useRef(null);
  const suppressShareToastRef = useRef(false);
  activeCallRef.current = activeCall;
  const deviceIdRef = useRef(deviceId);
  deviceIdRef.current = deviceId;
  const rejectCallRef = useRef(rejectCall);
  rejectCallRef.current = rejectCall;
  const swipeDeclinedCallRef = useRef(null);
  const pipDragRef = useRef({ startX: 0, startY: 0, startedAt: 0 });
  const pipBoundsRef = useRef(null);
  const pipPositionRef = useRef({ x: 0, y: 0 });
  const pipResponderRef = useRef(null);
  const incomingSwipeResponderRef = useRef(null);
  if (!incomingSwipeResponderRef.current) {
    incomingSwipeResponderRef.current = PanResponder.create({
      onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > 14 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.4,
      onPanResponderRelease: (_event, gesture) => {
        const call = activeCallRef.current;
        const swipedAway = Math.abs(gesture.dx) >= 90 || Math.abs(gesture.vx) >= 0.65;
        if (!swipedAway || call?.direction !== 'incoming' || call?.status !== 'ringing') return;
        if (swipeDeclinedCallRef.current === call.callId) return;
        swipeDeclinedCallRef.current = call.callId;
        Promise.resolve(rejectCallRef.current?.(call.callId)).catch((error) => {
          swipeDeclinedCallRef.current = null;
          Toast.show({ type: 'error', text1: ui('Could not reject call'), text2: error?.message });
        });
      },
      onPanResponderTerminate: () => {},
    });
  }
  const incomingSwipeHandlers = incomingSwipeResponderRef.current.panHandlers;
  emitSignalRef.current = emitCallSignal;
  endCallRef.current = endCall;

  const [mediaState, setMediaState] = useState({
    status: 'idle',
    microphoneEnabled: true,
    cameraEnabled: false,
    videoEnabled: false,
    screenSharing: false,
    screenSharePending: false,
    onHold: false,
    resumeFailed: false,
    screenShareInterrupted: false,
    facingMode: 'user',
    audioRoute: 'unknown',
    audioRouteAvailable: [],
    audioRouteSupported: false,
    localVideoStream: null,
    remoteStream: null,
  });
  const mediaRef = useRef(null);
  if (!mediaRef.current) {
    mediaRef.current = createNativeCallMedia({
      emitSignal: (event, payload) => emitSignalRef.current?.(event, payload),
      onState: setMediaState,
      pickerRef,
    });
  }
  const media = mediaRef.current;
  const conferenceRef = useRef(null);
  const [conferenceStreams, setConferenceStreams] = useState([]);

  const [remoteMediaMode, setRemoteMediaMode] = useState(null);
  const [remoteVideoAccepted, setRemoteVideoAccepted] = useState(false);
  const [minimized, setMinimized] = useState(false);
  useEffect(() => { setMinimized(false); }, [activeCall?.callId]);
  useEffect(() => { setRemoteMediaMode(null); setRemoteVideoAccepted(false); }, [activeCall?.callId]);
  const [showParticipants, setShowParticipants] = useState(false);
  const [showAudioRoutes, setShowAudioRoutes] = useState(false);
  const [participantUserId, setParticipantUserId] = useState('');
  const [showParticipantPicker, setShowParticipantPicker] = useState(false);
  // 1-to-1 video: tap the picture-in-picture to swap it with the main
  // view; drag it and it snaps to the nearest corner. Group video: tap a
  // tile to pin it large, tap again to return to the grid.
  const [videoSwapped, setVideoSwapped] = useState(false);
  const [pinnedParticipantId, setPinnedParticipantId] = useState(null);
  const [pipPosition, setPipPosition] = useState(null);
  const [appForeground, setAppForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setAppForeground(state === 'active'));
    return () => subscription.remove();
  }, []);
  useEffect(() => { setVideoSwapped(false); setPinnedParticipantId(null); setPipPosition(null); }, [activeCall?.callId]);
  useEffect(() => { setShowParticipantPicker(false); setParticipantUserId(''); }, [activeCall?.callId]);
  const [recentRoomHistory, setRecentRoomHistory] = useState([]);
  const [elapsed, setElapsed] = useState(0);
  const elapsedAnchorRef = useRef({ callId: null, startedAtMs: null });

  const callId = activeCall?.callId;
  const callStatus = activeCall?.status;
  const callConnected = isConnectedCallStatus(callStatus) && isCallOwner(activeCall, deviceId);
  const callAcceptedAt = activeCall?.acceptedAt || activeCall?.answeredAt
    || activeCall?.connectedAt || activeCall?.startedAt || null;

  // In-call counter (audio and video): starts when the call is
  // answered/connected on this device, ticks every second, and is cleaned
  // up on end/unmount. The anchor is kept per callId so re-renders,
  // minimise/restore and accepted<->connected status aliases never reset it.
  useEffect(() => {
    if (!callId || !callConnected) {
      if (!callId || ENDED_STATUSES.includes(callStatus)) {
        elapsedAnchorRef.current = { callId: null, startedAtMs: null };
        setElapsed(0);
      }
      return undefined;
    }
    const serverAnchor = callConnectedAtMs(activeCallRef.current);
    if (elapsedAnchorRef.current.callId !== String(callId)
      || !elapsedAnchorRef.current.startedAtMs) {
      elapsedAnchorRef.current = {
        callId: String(callId),
        startedAtMs: serverAnchor ? Math.min(serverAnchor, Date.now()) : Date.now(),
      };
    } else if (serverAnchor && serverAnchor < elapsedAnchorRef.current.startedAtMs) {
      elapsedAnchorRef.current.startedAtMs = serverAnchor;
    }
    const tick = () => setElapsed(Math.max(0, Math.floor(
      (Date.now() - elapsedAnchorRef.current.startedAtMs) / 1000,
    )));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [callId, callConnected, callAcceptedAt]);
  const elapsedLabel = elapsed >= 3600
    ? `${Math.floor(elapsed / 3600)}:${String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`
    : `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  const callType = activeCall?.callType;
  const callDirection = activeCall?.direction;
  const viewingSharedScreen = callConnected && remoteMediaMode === 'screen' && !lockedOnly && !minimized && !mediaState.onHold;
  const sharedLandscape = viewingSharedScreen && width > height;
  useEffect(() => {
    if (!viewingSharedScreen) return undefined;
    const orientation = NativeModules?.RentalHubAudioRoute?.setSharedScreenOrientation;
    if (!orientation) return undefined;
    void Promise.resolve(NativeModules.RentalHubAudioRoute.setSharedScreenOrientation(true)).catch(() => {});
    return () => { void Promise.resolve(NativeModules.RentalHubAudioRoute.setSharedScreenOrientation(false)).catch(() => {}); };
  }, [viewingSharedScreen]);
  const displayParticipants = useMemo(() => normalizeParticipants(activeCall), [activeCall]);

  const showMediaError = useCallback((error) => {
    Toast.show({
      type: 'error',
      text1: ui('Camera or microphone problem'),
      text2: ui('Check permissions in Settings. The call has not been ended.'),
    });
  }, []);

  useEffect(() => {
    if (!callId || ENDED_STATUSES.includes(callStatus) || isPassiveCall(activeCallRef.current)) {
      void media.stop();
      return;
    }
    // Only the initiating/answering device runs media.
    if (!callConnected) return;

    const call = activeCallRef.current;
    let current = true;
    void media.start(call, { initiator: !call?.roomGuest && call?.direction === 'outgoing' }).then(peer => {
      if (!current || !peer || !CallPeer || !CallStream) return;
      conferenceRef.current = createConferencePeers({
        Peer: CallPeer, Stream: CallStream, configuration: { iceServers: media.getConferenceIceServers() },
        tracks: media.getConferenceTracks, publish: setConferenceStreams,
        send: payload => emitSignalRef.current?.('call:conference:signal', { callId: call.callId, ...payload }),
      });
      void emitSignalRef.current?.('call:conference:ready', { callId: call.callId });
    }).catch(showMediaError);
    return () => {
      current = false;
      conferenceRef.current?.close();
      conferenceRef.current = null;
      setConferenceStreams([]);
    };
  }, [callId, callStatus, callConnected, callType, callDirection, media, showMediaError]);

  useEffect(() => {
    void conferenceRef.current?.updateTracks().catch(() => {});
  }, [mediaState.microphoneEnabled, mediaState.cameraEnabled, mediaState.screenSharing, mediaState.onHold, mediaState.localVideoStream]);

  useEffect(() => {
    const offState = subscribe('call:conference:state', room => {
      if (activeCallRef.current?.callId !== room.callId) return;
      if (!isCallOwner(activeCallRef.current, deviceIdRef.current)) return;
      void conferenceRef.current?.sync(conferencePeerIds(room, user?.id), user?.id).catch(() => {});
    });
    const offSignal = subscribe('call:conference:signal', payload => {
      if (activeCallRef.current?.callId !== payload.callId) return;
      if (!isCallOwner(activeCallRef.current, deviceIdRef.current)) return;
      void conferenceRef.current?.signal(Number(payload.from), payload).catch(() => {});
    });
    return () => { offState(); offSignal(); };
  }, [subscribe, user?.id]);

  useEffect(() => {
    if (!callId || !callConnected) return undefined;
    return watchCallInterruptions(state => { void media.setInterruption(state).catch(() => {}); });
  }, [callId, callConnected, media]);

  useEffect(() => {
    const unsubscribeOffer = subscribe('call:signal:offer', async ({ callId: signalCallId, description } = {}) => {
      const call = activeCallRef.current;
      if (!call || !isConnectedCallStatus(call.status) || !isCallOwner(call, deviceIdRef.current) || String(call.callId) !== String(signalCallId) || !description) return;
      try {
        await media.start(call, { initiator: false });
        await media.handleOffer({ callId: signalCallId, description });
      } catch (error) {
        showMediaError(error);
      }
    });

    const unsubscribeAnswer = subscribe('call:signal:answer', ({ callId: signalCallId, description } = {}) => {
      const call = activeCallRef.current;
      if (!call || !isCallOwner(call, deviceIdRef.current) || String(call.callId) !== String(signalCallId) || !description) return;
      void media.handleAnswer({ callId: signalCallId, description });
    });

    const unsubscribeIce = subscribe('call:signal:ice-candidate', ({ callId: signalCallId, candidate } = {}) => {
      const call = activeCallRef.current;
      if (!call || !isCallOwner(call, deviceIdRef.current) || String(call.callId) !== String(signalCallId) || !candidate) return;
      media.handleIce({ callId: signalCallId, candidate });
    });

    const unsubscribeMediaState = subscribe('call:signal:media-state', ({ callId: signalCallId, mode } = {}) => {
      if (isCallOwner(activeCallRef.current, deviceIdRef.current) && String(activeCallRef.current?.callId) === String(signalCallId) && ['camera', 'screen', 'off', 'hold'].includes(mode)) {
        setRemoteMediaMode(mode);
      }
    });
    const unsubscribeReconnect = subscribe('connect', () => {
      if (isConnectedCallStatus(activeCallRef.current?.status) && isCallOwner(activeCallRef.current, deviceIdRef.current)) void media.relayMediaState?.();
    });
    return () => {
      unsubscribeReconnect();
      unsubscribeMediaState();
      unsubscribeOffer();
      unsubscribeAnswer();
      unsubscribeIce();
    };
  }, [media, showMediaError, subscribe]);

  useEffect(() => subscribeAudioRouteChanges(() => {
    if (isConnectedCallStatus(activeCallRef.current?.status) && isCallOwner(activeCallRef.current, deviceIdRef.current)) void media.refreshRoute();
  }), [media]);

  useEffect(() => {
    let isMounted = true;
    const loadRecentHistory = async () => {
      if (!user?.id) return;
      try {
        const response = await voiceMonitorService.myCallRoomHistory();
        if (isMounted) setRecentRoomHistory(Array.isArray(response?.data) ? response.data : []);
      } catch (_error) {
        if (isMounted) setRecentRoomHistory([]);
      }
    };
    void loadRecentHistory();
    return () => { isMounted = false; };
    // callHistoryVersion bumps on call end and call:record-updated, so the
    // refreshed history includes the final duration.
  }, [user?.id, callHistoryVersion, callStatus]);

  useEffect(() => () => {
    if (shareTimeoutRef.current) clearTimeout(shareTimeoutRef.current);
    void media.stop();
  }, [media]);

  useEffect(() => {
    if (!mediaState.shareEndedBySystem) return;
    Toast.show({
      type: 'info',
      text1: ui('Screen sharing stopped'),
      text2: ui('Your device ended the screen share.'),
    });
  }, [mediaState.shareEndedBySystem]);
  useEffect(() => {
    if (!mediaState.screenShareInterrupted) return;
    Toast.show({ type: 'info', text1: ui('Screen sharing stopped for privacy'), text2: ui('Start sharing again when you are ready.') });
  }, [mediaState.screenShareInterrupted]);

  // Keep the screen awake for VIDEO only (local, remote, group, or screen
  // share/viewing) while connected and in the foreground. Audio calls
  // never hold it, so earpiece/loudspeaker audio can dim/off while the
  // mic and call continue. Upgrade enables, downgrade/end/background/
  // minimise/hold releases.
  const remoteVideoOnScreen = !mediaState.onHold && remoteMediaMode !== 'off'
    && Boolean(mediaState.remoteStream?.getVideoTracks?.().some((track) => track.readyState !== 'ended'));
  const groupVideoOnScreen = conferenceStreams.some(({ stream }) => stream?.getVideoTracks?.().some(
    (track) => track.readyState !== 'ended' && track.enabled !== false,
  ));
  const keepScreenAwake = shouldKeepScreenAwake({
    connected: callConnected,
    foreground: appForeground,
    minimized: minimized || lockedOnly,
    onHold: mediaState.onHold,
    localVideoEnabled: mediaState.videoEnabled,
    remoteVideo: remoteVideoOnScreen,
    groupVideo: groupVideoOnScreen,
    screenSharing: mediaState.screenSharing,
    viewingSharedScreen,
  });
  useEffect(() => { setVideoScreenAwake(keepScreenAwake); }, [keepScreenAwake]);
  useEffect(() => () => setVideoScreenAwake(false), []);

  if (!activeCall) return null;

  const isIncoming = activeCall.direction === 'incoming' && activeCall.status === 'ringing';
  const isAccepted = callConnected;
  const isOutgoingRinging = activeCall.direction === 'outgoing' && activeCall.status === 'ringing';
  const canMinimizeCall = isAccepted || isOutgoingRinging;
  const hostsCall = Number(activeCall.hostUserId || activeCall.caller?.id) === Number(user?.id);
  const canSearchParticipants = ['super_admin', 'recruitment_admin', 'super_support_admin', 'super_financial_admin',
    'financial_admin', 'super_lawyer', 'super_fumigation_admin', 'super_transportation_admin'].includes(user?.user_type);
  const isClosing = ENDED_STATUSES.includes(activeCall.status);
  const localUrl = getStreamUrl(mediaState.localVideoStream);
  const remoteUrl = getStreamUrl(mediaState.remoteStream);
  const videoRequest = remoteMediaMode === 'camera' && !mediaState.onHold && !remoteVideoAccepted && !mediaState.videoEnabled && !['video', 'virtual_tour'].includes(callType);
  const callOnHold = Boolean(mediaState.onHold || remoteMediaMode === 'hold');
  // Approved counter wording is exactly 'Connected · 00:00' once the call
  // is accepted (audio, video, minimised and locked views all use this
  // label). Media sub-states ('Ready', 'Video ready', 'Connecting…')
  // must not replace it; hold is the only exception.
  const callStatusLabel = callOnHold ? ui('Call on hold') : ui('Connected');
  const outgoingStatusLabel = activeCall.receiverAlerted ? ui('Ringing…') : ui('Calling…');
  const hasRemoteVideo = !callOnHold && remoteMediaMode !== 'off' && !videoRequest && Boolean(remoteUrl && mediaState.remoteStream?.getVideoTracks?.().some(
    (track) => track.readyState !== 'ended',
  ));
  const participantColors = ['#3B82F6', colors.navySoft, '#1D4ED8', '#10B981', '#F59E0B', '#EF4444'];
  // Group video tiles: everyone in the room (cap 5), local included,
  // audio-only people as avatar tiles. Conference streams supply the
  // guest video; the original pair keeps its primary connection.
  const conferenceStreamMap = {};
  for (const { id, stream } of conferenceStreams) conferenceStreamMap[id] = stream;
  const groupPeople = [...displayParticipants];
  for (const { id } of conferenceStreams) {
    if (!groupPeople.some((person) => Number(person.id) === Number(id))) {
      groupPeople.push({ id, name: ui('Participant') });
    }
  }
  const tiles = groupTiles({
    people: groupPeople,
    streams: conferenceStreamMap,
    localId: user?.id,
    localStream: mediaState.localVideoStream,
    localVideoEnabled: mediaState.videoEnabled,
  });
  const isGroupCall = tiles.length > 2;
  const pinnedTile = tiles.find((tile) => tile.id === pinnedParticipantId) || null;
  // A pinned person who leaves simply stops matching a tile, so the
  // grid returns on its own; no cleanup effect needed.
  // Draggable PiP (1-to-1): free drag clamped to the stage, snap to the
  // nearest corner on release, short tap swaps main/PiP.
  const pipWidth = compact ? 84 : 112;
  const pipHeight = compact ? 112 : 150;
  const pipBounds = {
    pipWidth, pipHeight, stageWidth: width, stageHeight: height,
    margin: 12, topInset: 84, bottomInset: 150,
  };
  const pipDefaultPosition = { x: width - pipWidth - 18, y: compact ? 96 : 108 };
  const pipCurrentPosition = pipPosition
    ? clampPipPosition({ ...pipPosition, ...pipBounds })
    : pipDefaultPosition;
  pipBoundsRef.current = pipBounds;
  pipPositionRef.current = pipCurrentPosition;
  if (!pipResponderRef.current) {
    pipResponderRef.current = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        pipDragRef.current = {
          startX: pipPositionRef.current.x,
          startY: pipPositionRef.current.y,
          startedAt: Date.now(),
        };
      },
      onPanResponderMove: (_event, gesture) => {
        setPipPosition(clampPipPosition({
          x: pipDragRef.current.startX + gesture.dx,
          y: pipDragRef.current.startY + gesture.dy,
          ...pipBoundsRef.current,
        }));
      },
      onPanResponderRelease: (_event, gesture) => {
        if (isTapGesture({ dx: gesture.dx, dy: gesture.dy, durationMs: Date.now() - pipDragRef.current.startedAt })) {
          setVideoSwapped((value) => !value);
          return;
        }
        setPipPosition(snapPipPosition({
          x: pipDragRef.current.startX + gesture.dx,
          y: pipDragRef.current.startY + gesture.dy,
        }, pipBoundsRef.current));
      },
      onPanResponderTerminate: (_event, gesture) => {
        setPipPosition(snapPipPosition({
          x: pipDragRef.current.startX + gesture.dx,
          y: pipDragRef.current.startY + gesture.dy,
        }, pipBoundsRef.current));
      },
    });
  }
  const participantSummary = displayParticipants.length > 1
    ? ui('{value0}-way support room', { value0: displayParticipants.length })
    : callTitle(activeCall);
  const availableRoutes = ['earpiece', 'speaker', 'bluetooth', 'wired'].filter(
    (route) => route === 'earpiece' || route === 'speaker' || mediaState.audioRouteAvailable.includes(route),
  );

  const safeAction = async (action, fallback) => {
    try {
      await action();
    } catch (error) {
      Toast.show({ type: 'error', text1: fallback, text2: error?.message });
    }
  };

  const toggleMicrophone = () => {
    if (mediaState.onHold) return;
    void media.setMicrophoneEnabled(!mediaState.microphoneEnabled);
  };

  const toggleVideo = () => {
    if (mediaState.onHold) return;
    if (mediaState.screenSharing || mediaState.screenSharePending) {
      Toast.show({ type: 'info', text1: ui('Stop screen sharing first') });
      return;
    }
    void media.setVideoEnabled(!mediaState.videoEnabled).catch((error) => {
      Toast.show({ type: 'error', text1: ui('Could not change video'), text2: error?.message });
    });
  };

  const switchCamera = () => {
    void media.switchCamera().catch((error) => {
      const message = error?.message === 'STOP_SHARING_FIRST'
        ? ui('Stop screen sharing first')
        : ui('Could not switch camera');
      Toast.show({ type: 'error', text1: message, text2: error?.message });
    });
  };

  const handleScreenShare = () => {
    if (mediaState.onHold) return;
    if (mediaState.screenSharePending) {
      suppressShareToastRef.current = true;
      void media.cancelScreenShare();
      return;
    }
    if (mediaState.screenSharing) {
      void safeAction(() => media.stopScreenShare(), ui('Could not stop screen sharing'));
      return;
    }
    if (!mediaDevicesAvailable()) {
      Toast.show({ type: 'error', text1: ui('Screen sharing is unavailable in this app version.') });
      return;
    }

    suppressShareToastRef.current = false;
    const pending = media.startScreenShare();
    if (Platform.OS === 'ios') {
      shareTimeoutRef.current = setTimeout(() => {
        suppressShareToastRef.current = true;
        void media.cancelScreenShare();
        Toast.show({
          type: 'info',
          text1: ui('Screen sharing did not start'),
          text2: ui('Choose Amana RentalHub Screen Share in the picker, then try again.'),
        });
      }, 20000);
    }
    Promise.resolve(pending).then((started) => {
      if (started === false && Platform.OS === 'ios' && !suppressShareToastRef.current) {
        Toast.show({ type: 'info', text1: ui('Screen sharing did not start') });
      }
    }).catch((error) => {
      if (suppressShareToastRef.current) return;
      Toast.show({
        type: 'error',
        text1: error?.name === 'NotAllowedError' ? ui('Screen sharing was cancelled') : ui('Could not start screen sharing'),
        text2: error?.message,
      });
    }).finally(() => {
      if (shareTimeoutRef.current) clearTimeout(shareTimeoutRef.current);
      shareTimeoutRef.current = null;
      suppressShareToastRef.current = false;
    });
  };

  const handleAudioRoute = (route) => {
    setShowAudioRoutes(false);
    void safeAction(async () => {
      await media.setAudioRoute(route);
    }, ui('Could not change audio output'));
  };

  const hangUp = async () => {
    await media.stop();
    await endCall(activeCall.callId);
  };

  const handleAddParticipant = async (selectedId = participantUserId) => {
    const parsedId = Number(String(selectedId).trim());
    if (!activeCall?.callId || !parsedId || !addCallParticipant) return;

    const response = await addCallParticipant({
      callId: activeCall.callId,
      userId: parsedId,
      role: 'participant',
    });

    if (response?.success) {
      setParticipantUserId('');
      setShowParticipantPicker(false);
      Toast.show({ type: 'info', text1: ui('Call invitation sent') });
    } else {
      Toast.show({
        type: 'error',
        text1: ui('Could not add participant'),
        text2: response?.message || ui('Please try another user.'),
      });
    }
  };

  const handleRemoveParticipant = async (targetUserId) => {
    if (!activeCall?.callId || !targetUserId || !removeCallParticipant) return;
    const response = await removeCallParticipant({ callId: activeCall.callId, userId: Number(targetUserId) });
    if (!response?.success) {
      Toast.show({ type: 'error', text1: ui('Could not remove participant'), text2: response?.message || ui('Please try again.') });
    }
  };

  const handleTransferHost = async (targetUserId) => {
    if (!activeCall?.callId || !targetUserId || !transferCallHost) return;
    const response = await transferCallHost({ callId: activeCall.callId, userId: Number(targetUserId) });
    if (!response?.success) {
      Toast.show({ type: 'error', text1: ui('Could not transfer host'), text2: response?.message || ui('Please try again.') });
    }
  };

  const renderControl = ({
    label,
    icon,
    onPress,
    active = true,
    danger = false,
    disabled = false,
    badge,
  }) => (
    <View style={styles.controlItem}>
      <TouchableOpacity
        accessibilityLabel={label}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        style={[
          styles.controlCircle,
          sharedLandscape && styles.sharedLandscapeControl,
          !active && styles.controlCircleOff,
          danger && styles.controlCircleDanger,
          disabled && styles.controlCircleDisabled,
        ]}
      >
        <Icon name={icon} size={compact ? 20 : 23} color={colors.white} />
      </TouchableOpacity>
      <AppText style={styles.controlLabel} numberOfLines={1}>{label}</AppText>
      {badge ? <View style={styles.controlBadge}><AppText style={styles.controlBadgeText}>{badge}</AppText></View> : null}
    </View>
  );

  const renderParticipantPanel = () => (
    <ScrollView style={styles.participantsPage} contentContainerStyle={{ padding: 20, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('Back to call')} onPress={() => { setShowParticipants(false); setShowParticipantPicker(false); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, marginBottom: 8 }}>
        <Icon name="arrow-back" size={22} color={colors.white} />
        <AppText style={{ color: colors.white, fontWeight: '600', fontSize: 16 }}>{ui('Back to call')}</AppText>
      </TouchableOpacity>
      <AppText style={styles.panelTitle}>{ui('People in this call')}</AppText>
      {displayParticipants.map((participant, index) => {
        const isHost = Number(activeCall?.hostUserId || activeCall?.caller?.id) === Number(user?.id);
        const isCurrentHost = Number(participant.id) === Number(activeCall?.hostUserId || activeCall?.caller?.id);
        const isPrimary = Number(participant.id) === Number(activeCall?.caller?.id)
          || Number(participant.id) === Number(activeCall?.receiver?.id);
        return (
          <View key={participant.id || `${participant.name}-${index}`} style={styles.participantRow}>
            <View style={[styles.participantAvatar, { backgroundColor: participantColors[index % participantColors.length] }]}>
              <AppText style={styles.participantAvatarText}>{getParticipantInitials(participant)}</AppText>
            </View>
            <View style={styles.participantDetails}>
              <AppText style={styles.participantName} numberOfLines={1}>{participant.name}</AppText>
              <AppText style={styles.participantMeta}>
                {participantRoleLabel(participant.role)} · {participantStatusLabel(participant.status)}
              </AppText>
            </View>
            {isAccepted && isHost && !isCurrentHost && isPrimary ? (
              <TouchableOpacity
                accessibilityLabel={ui('Make host')}
                accessibilityRole="button"
                onPress={() => void safeAction(() => handleTransferHost(participant.id), ui('Could not transfer host'))}
                style={styles.panelIconButton}
              >
                <Icon name="arrow-redo-outline" size={17} color={colors.white} />
              </TouchableOpacity>
            ) : null}
            {isAccepted && isHost && !isPrimary ? (
              <TouchableOpacity
                accessibilityLabel={ui('Remove participant')}
                accessibilityRole="button"
                onPress={() => void safeAction(() => handleRemoveParticipant(participant.id), ui('Could not remove participant'))}
                style={[styles.panelIconButton, styles.removeIconButton]}
              >
                <Icon name="close" size={17} color={colors.white} />
              </TouchableOpacity>
            ) : null}
          </View>
        );
      })}
      {isAccepted && hostsCall && canSearchParticipants ? (
        <View style={{ gap: 6, marginTop: 8 }}>
          <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: showParticipantPicker }}
            onPress={() => setShowParticipantPicker(value => !value)} style={styles.addParticipantSubmit}>
            <AppText style={styles.addParticipantSubmitText}>{ui('Add participant')}</AppText>
          </TouchableOpacity>
          {showParticipantPicker && <CallParticipantPicker key={callId} callId={callId}
            searchPeople={emitCallSignal} addPerson={handleAddParticipant} />}
        </View>
      ) : null}
      {isAccepted && hostsCall && !canSearchParticipants && activeCall.disputeId ? (
        <View style={styles.addParticipantRow}>
          <TextInput
            value={participantUserId}
            onChangeText={setParticipantUserId}
            keyboardType="numeric"
            placeholder={ui('User ID')}
            style={styles.addParticipantInput}
            placeholderTextColor="#94a3b8"
          />
          <TouchableOpacity
            accessibilityLabel={ui('Add participant')}
            accessibilityRole="button"
            style={styles.addParticipantSubmit}
            onPress={() => void safeAction(handleAddParticipant, ui('Could not add participant'))}
          >
            <AppText style={styles.addParticipantSubmitText}>{ui('Add')}</AppText>
          </TouchableOpacity>
        </View>
      ) : null}
      {recentRoomHistory.length > 0 ? (
        <View style={styles.historyBlock}>
          <AppText style={styles.panelTitle}>{ui('Recent room activity')}</AppText>
          {recentRoomHistory.slice(0, 3).map((event) => (
            <View key={event.id || `${event.callId}-${event.createdAt}`} style={styles.historyRow}>
              <AppText style={styles.historyAction}>{String(event.action || '').replace(/_/g, ' ')}</AppText>
              <AppText style={styles.historyMeta}>
                {event.actorName || ui('Someone')} → {event.targetName || ui('Room')}
                {callRecordDurationSeconds(event) > 0
                  ? ` · ${Math.floor(callRecordDurationSeconds(event) / 60)}:${String(callRecordDurationSeconds(event) % 60).padStart(2, '0')}`
                  : ''}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );

  const renderAudioRoutePanel = () => (
    <View style={styles.panel}>
      <AppText style={styles.panelTitle}>{ui('Audio output')}</AppText>
      {mediaState.audioRouteSupported ? availableRoutes.map((route) => (
        <TouchableOpacity
          key={route}
          accessibilityLabel={routeLabel(route)}
          accessibilityRole="button"
          accessibilityState={{ selected: mediaState.audioRoute === route }}
          onPress={() => handleAudioRoute(route)}
          style={[styles.routeRow, mediaState.audioRoute === route && styles.routeRowSelected]}
        >
          <Icon
            name={route === 'speaker' ? 'volume-high-outline' : route === 'bluetooth' ? 'bluetooth-outline' : 'ear-outline'}
            size={18}
            color={mediaState.audioRoute === route ? colors.blue : '#CBD5E1'}
          />
          <AppText style={[styles.routeLabel, mediaState.audioRoute === route && styles.routeLabelSelected]}>
            {routeLabel(route)}
          </AppText>
          {mediaState.audioRoute === route ? <Icon name="checkmark" size={18} color={colors.blue} /> : null}
        </TouchableOpacity>
      )) : (
        <AppText style={styles.panelBody}>{ui('Audio routing is not available on this device.')}</AppText>
      )}
    </View>
  );

  const renderConnectedCounter = (extraStyle) => (
    <View accessibilityLiveRegion="polite" style={[styles.connectedCounter, extraStyle]}>
      <View style={styles.connectedDot} />
      <AppText style={styles.connectedCounterText}>
        {callStatusLabel} · {elapsedLabel}{mediaState.callQuality?.poor ? ` · ${ui('Weak connection')}` : ''}
      </AppText>
    </View>
  );

  const FooterContainer = sharedLandscape ? ScrollView : View;
  const renderCallFooter = () => (
      <FooterContainer style={[styles.liveFooter, viewingSharedScreen && styles.sharedFooter, sharedLandscape && styles.sharedLandscapeFooter]}>
        {viewingSharedScreen && conferenceStreams.length > 0 && <ScrollView horizontal style={{ maxHeight: 94 }}>
          {conferenceStreams.map(({ id, stream }) => (
            <View key={id} style={{ width: 124, marginRight: 8 }}>
              {RTCView && stream.getVideoTracks().length > 0 && <RTCView streamURL={stream.toURL()} objectFit="contain" style={{ height: 68, width: '100%' }} />}
              <AppText style={styles.panelBody} numberOfLines={1}>{displayParticipants.find(person => Number(person.id) === id)?.name || ui('Participant')}</AppText>
            </View>
          ))}
        </ScrollView>}
        {showAudioRoutes ? renderAudioRoutePanel() : null}
        <View style={[styles.statusRow, sharedLandscape && styles.sharedLandscapeStatus]}>
          <AppText accessibilityLiveRegion="polite" style={styles.statusText}>
            {mediaState.callQuality?.poor ? ui('Weak connection') : ''}
          </AppText>
          <TouchableOpacity
            accessibilityLabel={ui('Audio output')}
            accessibilityRole="button"
            disabled={mediaState.onHold}
            onPress={() => {
              setShowAudioRoutes((current) => !current);
              setShowParticipants(false);
            }}
            style={styles.routeButton}
          >
            <Icon name="volume-high-outline" size={15} color={colors.white} />
            <AppText style={styles.routeButtonText}>{routeLabel(mediaState.audioRoute)}</AppText>
          </TouchableOpacity>
        </View>
        {mediaState.callQuality?.poor && <AppText accessibilityLiveRegion="polite" style={{color:'#FCD34D',fontSize:typeScale.xs,lineHeight:18,textAlign:'center',marginBottom:8}}>{ui('Weak connection. Turn off camera for clearer audio.')}</AppText>}
        {mediaState.resumeFailed && <TouchableOpacity accessibilityRole="button" onPress={() => void media.retryResume()} style={{ padding: 12, alignSelf: 'center', backgroundColor: '#075985', borderRadius: 10 }}>
          <AppText style={styles.shareBannerText}>{ui('Retry call audio and video')}</AppText>
        </TouchableOpacity>}

        <View style={[styles.controlBar, sharedLandscape && styles.sharedLandscapeControlBar]}>
          {renderControl({
            label: mediaState.microphoneEnabled ? ui('Mute') : ui('Unmute'),
            icon: mediaState.microphoneEnabled ? 'mic-outline' : 'mic-off-outline',
            onPress: toggleMicrophone,
            active: mediaState.microphoneEnabled,
            disabled: mediaState.onHold,
          })}
          {renderControl({
            label: mediaState.videoEnabled ? ui('Camera off') : ui('Add video'),
            icon: mediaState.videoEnabled ? 'videocam-outline' : 'videocam-off-outline',
            onPress: toggleVideo,
            active: mediaState.videoEnabled,
            disabled: mediaState.screenSharePending || mediaState.onHold,
          })}
          {mediaState.videoEnabled && !mediaState.screenSharing ? renderControl({
            label: ui('Flip'),
            icon: 'camera-reverse-outline',
            onPress: switchCamera,
          }) : null}
          {renderControl({
            label: mediaState.screenSharePending
              ? ui('Cancel share')
              : mediaState.screenSharing ? ui('Stop sharing') : ui('Share screen'),
            icon: mediaState.screenSharePending ? 'close-circle-outline' : 'screen-share-outline',
            onPress: handleScreenShare,
            active: mediaState.screenSharing,
            disabled: mediaState.onHold,
          })}
          {renderControl({
            label: ui('End'),
            icon: 'call',
            onPress: () => void safeAction(hangUp, ui('Could not end call')),
            danger: true,
          })}
        </View>
      </FooterContainer>
  );

  const renderGroupTile = (tile, tileStyle) => {
    const tileUrl = tile.hasVideo ? getStreamUrl(tile.stream) : null;
    const isPinned = pinnedTile?.id === tile.id;
    return (
      <TouchableOpacity
        key={tile.id}
        accessibilityRole="button"
        accessibilityLabel={isPinned ? ui('Unpin {value0}', { value0: tile.name }) : ui('Pin {value0}', { value0: tile.name })}
        accessibilityState={{ selected: isPinned }}
        onPress={() => setPinnedParticipantId(isPinned ? null : tile.id)}
        style={[styles.groupTile, tileStyle]}
      >
        {tileUrl && RTCView ? (
          <RTCView mirror={tile.isLocal} objectFit="cover" streamURL={tileUrl} style={styles.groupTileVideo} />
        ) : (
          <View style={styles.groupTilePlaceholder}>
            <View style={[styles.groupTileAvatar, { backgroundColor: participantColors[tile.id % participantColors.length] }]}>
              <AppText style={styles.groupTileAvatarText}>{getParticipantInitials(tile)}</AppText>
            </View>
          </View>
        )}
        <AppText style={styles.groupTileLabel} numberOfLines={1}>
          {tile.isLocal ? ui('You') : tile.name}
        </AppText>
        {isPinned ? (
          <View style={styles.groupTilePin}><Icon name="pin" size={14} color={colors.white} /></View>
        ) : null}
      </TouchableOpacity>
    );
  };

  const renderGroupGrid = () => {
    if (pinnedTile) {
      const others = tiles.filter((tile) => tile.id !== pinnedTile.id);
      return (
        <View style={styles.groupGrid}>
          {renderGroupTile(pinnedTile, styles.groupTilePinned)}
          <View style={styles.groupTileRow}>
            {others.map((tile) => renderGroupTile(tile, styles.groupTileSmall))}
          </View>
        </View>
      );
    }
    const columns = gridColumns(tiles.length);
    const rows = Math.ceil(tiles.length / columns);
    const tileStyle = {
      width: columns === 1 ? '100%' : '48.5%',
      height: rows <= 1 ? '100%' : rows === 2 ? '49%' : '32.5%',
    };
    return (
      <View style={[styles.groupGrid, styles.groupGridWrap]}>
        {tiles.map((tile) => renderGroupTile(tile, tileStyle))}
      </View>
    );
  };

  const renderLiveCall = () => (
    <>
      {!viewingSharedScreen && <View style={styles.videoStage}>
        {isGroupCall ? (
          <>
            {renderGroupGrid()}
            {renderConnectedCounter(styles.connectedCounterVideo)}
          </>
        ) : videoSwapped && localUrl && mediaState.videoEnabled ? (
          <RTCView mirror objectFit="cover" streamURL={localUrl} style={styles.remoteVideo} />
        ) : !videoSwapped && hasRemoteVideo ? (
          <RTCView mirror={false} objectFit={remoteMediaMode === 'camera' ? 'cover' : 'contain'} streamURL={remoteUrl} style={styles.remoteVideo} />
        ) : (
          <View style={styles.remotePlaceholder}>
            {renderConnectedCounter(styles.connectedCounterAboveAvatar)}
            {callOnHold || remoteMediaMode === 'off' || videoRequest ? <BrandLogoMark size={104} surface="dark" /> : otherPartyAvatar(activeCall, 104, 'dark')}
            <AppText style={styles.remoteName}>{otherPartyName(activeCall)}</AppText>
            {otherPartyDetails(activeCall) ? (
              <AppText style={styles.remoteIdentityDetail}>{otherPartyDetails(activeCall)}</AppText>
            ) : null}
            <AppText style={styles.remoteStatus}>
              {callOnHold ? ui('Call on hold') : remoteMediaMode === 'off' ? ui('Video paused') : videoRequest ? ui('Video call requested') : mediaState.status === 'connected'
                ? mediaState.videoEnabled ? ui('Waiting for remote video…') : ui('Audio call')
                : ui('Connecting media…')}
            </AppText>
            {videoRequest ? <View style={{ flexDirection: 'row', gap: 16 }}>
              <TouchableOpacity accessibilityRole="button" onPress={() => setRemoteVideoAccepted(true)} style={{ padding: 12, minHeight: 44 }}>
                <AppText style={styles.remoteName}>{ui('Accept video')}</AppText>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" onPress={() => setRemoteMediaMode('off')} style={{ padding: 12, minHeight: 44 }}>
                <AppText style={styles.remoteName}>{ui('Decline')}</AppText>
              </TouchableOpacity>
            </View> : null}
          </View>
        )}
        {!isGroupCall && ((localUrl && mediaState.videoEnabled) || hasRemoteVideo) ? (
          <View
            accessible
            accessibilityRole="button"
            accessibilityLabel={ui('Swap video')}
            onAccessibilityTap={() => setVideoSwapped((value) => !value)}
            {...pipResponderRef.current.panHandlers}
            style={[styles.localPreview, {
              width: pipWidth, height: pipHeight,
              left: pipCurrentPosition.x, top: pipCurrentPosition.y,
              right: undefined,
            }]}
          >
            {videoSwapped ? (
              hasRemoteVideo ? (
                <RTCView mirror={false} objectFit="cover" streamURL={remoteUrl} style={styles.localVideo} pointerEvents="none" />
              ) : (
                <View style={[styles.groupTilePlaceholder, { pointerEvents: 'none' }]}>
                  {otherPartyAvatar(activeCall, 44, 'dark')}
                </View>
              )
            ) : localUrl && mediaState.videoEnabled ? (
              <RTCView mirror objectFit="cover" streamURL={localUrl} style={styles.localVideo} pointerEvents="none" />
            ) : (
              <View style={[styles.groupTilePlaceholder, { pointerEvents: 'none' }]}>
                <AppText style={styles.localLabel}>{ui('Camera off')}</AppText>
              </View>
            )}
            <AppText style={styles.localLabel}>{videoSwapped ? otherPartyName(activeCall) : ui('You')}</AppText>
          </View>
        ) : null}
        {!isGroupCall && (hasRemoteVideo || (videoSwapped && localUrl && mediaState.videoEnabled))
          ? renderConnectedCounter(styles.connectedCounterVideo) : null}
      </View>}

      <View style={[styles.liveTopBar, viewingSharedScreen && styles.sharedTopBar]}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('Return to app')} onPress={() => setMinimized(true)}
          style={[styles.topButton, { marginRight: 10 }]}>
          <Icon name="arrow-back" size={22} color={colors.white} />
        </TouchableOpacity>
        <View style={styles.liveIdentity}>
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <AppText style={styles.liveBadgeText}>{ui('LIVE')}</AppText>
          </View>
          <AppText style={styles.liveTitle} numberOfLines={1}>
            {displayParticipants.length > 1 ? participantSummary : otherPartyName(activeCall)}
          </AppText>
          <AppText style={styles.liveSubtitle} numberOfLines={1}>
            {displayParticipants.length > 1
              ? ui('{value0} people connected', { value0: displayParticipants.length })
              : otherPartyDetails(activeCall) || ui('With {value0}', { value0: otherPartyName(activeCall) })}
          </AppText>
          {activeCall.propertyTitle ? (
            <AppText style={styles.liveProperty} numberOfLines={1}>{activeCall.propertyTitle}</AppText>
          ) : null}
        </View>
        <TouchableOpacity
          accessibilityLabel={ui('People in this call')}
          accessibilityRole="button"
          onPress={() => {
            setShowParticipants((current) => !current);
            setShowAudioRoutes(false);
          }}
          style={styles.topButton}
        >
          <Icon name="people-outline" size={20} color={colors.white} />
        </TouchableOpacity>
      </View>

      {(mediaState.screenSharing || mediaState.screenSharePending) ? (
        <View style={[styles.shareBanner, viewingSharedScreen && styles.sharedBanner]}>
          {mediaState.screenSharePending ? <ActivityIndicator color={colors.white} size="small" /> : <Icon name="desktop-outline" size={16} color={colors.white} />}
          <AppText style={styles.shareBannerText}>
            {mediaState.screenSharePending ? ui('Starting screen share…') : ui('You are sharing your screen')}
          </AppText>
          {mediaState.screenSharePending ? (
            <TouchableOpacity
              accessibilityLabel={ui('Cancel')}
              accessibilityRole="button"
              onPress={handleScreenShare}
              style={styles.shareCancelButton}
            >
              <AppText style={styles.shareCancelText}>{ui('Cancel')}</AppText>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {viewingSharedScreen ? (<View style={[styles.sharedBody, sharedLandscape && styles.sharedLandscapeBody]}>
        {hasRemoteVideo && RTCView ? <SharedScreenViewer RTCView={RTCView} streamURL={remoteUrl} />
          : <View style={styles.sharedWaiting}><ActivityIndicator color="#fff" /><AppText style={styles.remoteStatus}>{ui('Waiting for remote video…')}</AppText></View>}
        {renderCallFooter()}
      </View>) : renderCallFooter()}
    </>
  );

  const renderRingingCall = () => (
    <View style={styles.cardBody} {...(isIncoming ? incomingSwipeHandlers : {})}>
      {isOutgoingRinging && (
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('Return to app')}
          onPress={() => setMinimized(true)} style={[styles.topButton, styles.ringingBackButton]}>
          <Icon name="arrow-back" size={22} color={colors.blue} />
        </TouchableOpacity>
      )}
      <View style={styles.identityAvatar}>
        {otherPartyAvatar(activeCall, 84)}
      </View>
      <AppText style={styles.eyebrow}>
        {isClosing
          ? activeCall.status === 'missed'
            ? activeCall.direction === 'outgoing' ? (activeCall.receiverAlerted ? ui('No answer') : ui('Receiver alert not confirmed')) : ui('Missed call')
            : activeCall.status === 'rejected' ? ui('Call declined')
              : isPassiveCall(activeCall) ? ui('Answered on another device') : ui('Call ended')
          : isIncoming
            ? ui('INCOMING CALL')
            : ui('OUTGOING CALL')}
      </AppText>
      <AppText style={styles.title}>
        {displayParticipants.length > 1 ? participantSummary : otherPartyName(activeCall)}
      </AppText>
      <AppText style={styles.subtitle}>
        {displayParticipants.length > 1
          ? ui('{value0} active participants in this call room.', { value0: displayParticipants.length })
          : otherPartyDetails(activeCall) || (isIncoming
            ? ui('{value0} is requesting this session.', { value0: otherPartyName(activeCall) })
            : ui('With {value0}', { value0: otherPartyName(activeCall) }))}
      </AppText>
      {isIncoming ? <AppText style={styles.subtitle}>{ui('Swipe sideways to decline')}</AppText> : null}
      {!isIncoming && !isClosing && <AppText style={styles.subtitle}>{outgoingStatusLabel}</AppText>}
      {activeCall.propertyTitle ? <AppText style={styles.propertyText}>{activeCall.propertyTitle}</AppText> : null}{isIncoming ? <AppText style={styles.subtitle}>{['video','virtual_tour'].includes(callType) ? ui('Video call') : ui('Audio call')}</AppText> : null}

      {isIncoming ? (
        <View style={{ alignItems: 'center', gap: 8, marginBottom: 12 }}>
          {[ui("Can't talk now"), ui('Please send a message'), ui('Call me later')].map((preset) => (
            <TouchableOpacity key={preset} accessibilityRole="button" accessibilityLabel={`${ui('Decline with message')}: ${preset}`}
              onPress={() => void safeAction(() => rejectCall(activeCall.callId, preset), ui('Could not reject call'))}
              style={{ minHeight: 44, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.14)' }}>
              <AppText style={{ color: colors.white, fontSize: 14 }}>{preset}</AppText>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
      {activeCall.declineMessage ? <AppText style={styles.subtitle}>{activeCall.declineMessage}</AppText> : null}
      {isIncoming ? (
        <View style={styles.actions}>
          <TouchableOpacity
            accessibilityLabel={ui('Reject call')}
            accessibilityRole="button"
            style={[styles.roundButton, styles.rejectButton]}
            onPress={() => void safeAction(() => rejectCall(activeCall.callId), ui('Could not reject call'))}
          >
            <Icon name="close" size={24} color={colors.white} /><AppText style={{color:colors.white,fontSize:12}}>{ui('Reject')}</AppText>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityLabel={ui('Accept call')}
            accessibilityRole="button"
            style={[styles.roundButton, styles.acceptButton]}
            onPress={() => void safeAction(() => acceptCall(activeCall.callId), ui('Could not accept call'))}
          >
            <Icon name="call" size={24} color={colors.white} /><AppText style={{color:colors.white,fontSize:12}}>{ui('Accept')}</AppText>
          </TouchableOpacity>
        </View>
      ) : isClosing ? (
        <TouchableOpacity accessibilityRole="button" style={styles.closeButton} onPress={clearCall}>
          <AppText style={styles.closeButtonText}>{ui('Close')}</AppText>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.endButton, styles.rejectWideButton]}
          onPress={() => void safeAction(hangUp, ui('Could not cancel call'))}
        >
          <Icon name="close" size={18} color={colors.white} />
          <AppText style={styles.endButtonText}>{ui('Cancel request')}</AppText>
        </TouchableOpacity>
      )}
    </View>
  );

  if (lockedOnly) {
    return (
      <View style={[styles.liveBackdrop, { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }]} {...(isIncoming ? incomingSwipeHandlers : {})}>
        {isAccepted ? renderConnectedCounter(styles.connectedCounterAboveAvatar) : null}
        {otherPartyAvatar(activeCall, 80, 'dark')}
        <AppText style={{ color: colors.white, fontSize: 22, marginTop: 18 }}>{ui('Amana RentalHub NG')}</AppText>
        <AppText style={{ color: colors.white, fontSize: 24, marginTop: 12, textAlign: 'center' }}>{otherPartyName(activeCall)}</AppText>
        {otherPartyDetails(activeCall) ? <AppText style={{ color: '#CBD5E1', marginTop: 6, textAlign: 'center' }}>{otherPartyDetails(activeCall)}</AppText> : null}
        {!isAccepted ? <AppText style={{ color: colors.white, marginVertical: 16 }}>
          {isClosing ? ui('Call ended') : isIncoming ? ui('Incoming call') : outgoingStatusLabel}
        </AppText> : <View style={{ height: 16 }} />}
        {isIncoming ? (
          <View style={styles.controlBar}>
            {renderControl({ label: ui('Reject call'), icon: 'close', danger: true, onPress: () => void safeAction(() => rejectCall(activeCall.callId), ui('Could not reject call')) })}
            {renderControl({ label: ui('Accept call'), icon: 'call-outline', onPress: () => void safeAction(() => acceptCall(activeCall.callId), ui('Could not accept call')) })}
          </View>
        ) : isAccepted ? (
          <View style={styles.controlBar}>
            {renderControl({ label: mediaState.microphoneEnabled ? ui('Mute') : ui('Unmute'), icon: 'mic-outline', onPress: toggleMicrophone, disabled: mediaState.onHold })}
            {renderControl({ label: ui('Audio output'), icon: 'volume-high-outline', onPress: () => setShowAudioRoutes(current => !current), disabled: mediaState.onHold })}
            {renderControl({ label: ui('End'), icon: 'call', danger: true, onPress: () => void safeAction(hangUp, ui('Could not end call')) })}
          </View>
        ) : null}
        {mediaState.callQuality?.poor && <AppText accessibilityLiveRegion="polite" style={{color:'#FCD34D',fontSize:typeScale.xs,lineHeight:18,textAlign:'center',marginBottom:8}}>{ui('Weak connection. Turn off camera for clearer audio.')}</AppText>}
        {mediaState.resumeFailed && <TouchableOpacity accessibilityRole="button" onPress={() => void media.retryResume()} style={{ padding: 16 }}><AppText style={{ color: colors.white }}>{ui('Retry call audio and video')}</AppText></TouchableOpacity>}
        {isAccepted && showAudioRoutes ? renderAudioRoutePanel() : null}
      </View>
    );
  }

  if (canMinimizeCall && minimized) {
    return (
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={ui('Return to call')} onPress={() => setMinimized(false)}
        style={{ position: 'absolute', top: insets.top + 8, right: 12, zIndex: 9999, elevation: 12,
          backgroundColor: '#075985', borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12 }}>
        <Icon name={mediaState.screenSharing ? 'desktop-outline' : 'call-outline'} size={20} color={colors.white} />
        <AppText style={{ color: colors.white, fontWeight: '700', fontSize: 16, fontVariant: ['tabular-nums'] }}>{isOutgoingRinging ? `${outgoingStatusLabel} · ${ui('Return to call')}` : callOnHold ? `${ui('Call on hold')} · ${ui('Return to call')}` : mediaState.screenSharing ? `${callStatusLabel} · ${elapsedLabel} · ${ui('Return to call')}` : `${callStatusLabel} · ${elapsedLabel} · ${ui('Return to call')}`}</AppText>
      </TouchableOpacity>
    );
  }

  return (
    <Modal transparent animationType="fade" visible statusBarTranslucent
      supportedOrientations={viewingSharedScreen ? ['portrait', 'landscape-left', 'landscape-right'] : ['portrait']}
      onRequestClose={() => { if (canMinimizeCall) setMinimized(true); }}>
      {Platform.OS === 'ios' && ScreenCapturePickerView ? (
        <View pointerEvents="none" style={styles.hiddenPicker}>
          <ScreenCapturePickerView ref={pickerRef} style={styles.hiddenPicker} />
        </View>
      ) : null}
      <View
        style={[
          styles.backdrop,
          isAccepted && styles.liveBackdrop,
          { paddingTop: insets.top, paddingBottom: insets.bottom },
        ]}
      >
        {isAccepted && showParticipants ? renderParticipantPanel() : isAccepted ? (
          <View style={[styles.card, styles.liveCard]}>{renderLiveCall()}</View>
        ) : (
          <ScrollView style={styles.ringingScroll} keyboardShouldPersistTaps="handled">
            <View style={styles.card}>{renderRingingCall()}</View>
          </ScrollView>
        )}
      </View>
    </Modal>
  );
};

const mediaDevicesAvailable = () => {
  try {
    const WebRTC = require('react-native-webrtc');
    return Boolean(WebRTC?.mediaDevices?.getDisplayMedia);
  } catch (_error) {
    return false;
  }
};

const styles = StyleSheet.create({
  hiddenPicker: {
    height: 1,
    opacity: 0,
    position: 'absolute',
    width: 1,
  },
  backdrop: {
    alignItems: 'center',
    backgroundColor: 'rgba(7, 26, 61, 0.72)',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
  },
  liveBackdrop: {
    backgroundColor: '#020817',
    paddingHorizontal: 0,
  },
  ringingScroll: { maxWidth: 430, width: '100%', flexGrow: 0, flexShrink: 1 },
  card: {
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    maxWidth: 430,
    paddingVertical: 24,
    width: '100%',
    ...shadows.soft,
  },
  liveCard: {
    alignItems: 'stretch',
    backgroundColor: '#020817',
    borderRadius: 0,
    flex: 1,
    justifyContent: 'flex-start',
    maxWidth: undefined,
    paddingVertical: 0,
  },
  videoStage: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#020817',
  },
  remoteVideo: {
    ...StyleSheet.absoluteFillObject,
  },
  remotePlaceholder: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  remoteName: {
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.xl,
    marginTop: 18,
    textAlign: 'center',
  },
  remoteIdentityDetail: {
    color: '#CBD5E1',
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    marginTop: 6,
    textAlign: 'center',
  },
  remoteStatus: {
    color: '#CBD5E1',
    fontFamily: typography.regular,
    fontSize: typeScale.sm,
    lineHeight: 20,
    marginTop: 6,
    textAlign: 'center',
  },
  localPreview: {
    backgroundColor: '#111827',
    borderColor: 'rgba(255, 255, 255, 0.8)',
    borderRadius: 16,
    borderWidth: 2,
    height: 150,
    overflow: 'hidden',
    position: 'absolute',
    right: 18,
    top: 108,
    width: 112,
  },
  localPreviewCompact: {
    height: 112,
    right: 12,
    top: 96,
    width: 84,
  },
  localVideo: {
    ...StyleSheet.absoluteFillObject,
  },
  localLabel: {
    backgroundColor: 'rgba(2, 8, 23, 0.7)',
    borderRadius: 8,
    bottom: 6,
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: 10,
    left: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    position: 'absolute',
  },
  groupGrid: {
    flex: 1,
    paddingTop: 104,
    paddingBottom: 164,
    paddingHorizontal: 10,
    gap: 8,
  },
  groupGridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignContent: 'space-between',
  },
  groupTile: {
    backgroundColor: '#111827',
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  groupTilePinned: { flex: 3 },
  groupTileRow: { flex: 2, flexDirection: 'row', gap: 8 },
  groupTileSmall: { flex: 1 },
  groupTileVideo: { ...StyleSheet.absoluteFillObject },
  groupTilePlaceholder: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  groupTileAvatar: {
    alignItems: 'center',
    borderRadius: 32,
    height: 64,
    justifyContent: 'center',
    width: 64,
  },
  groupTileAvatarText: {
    color: colors.white,
    fontFamily: typography.bold,
    fontSize: 22,
  },
  groupTileLabel: {
    backgroundColor: 'rgba(2, 8, 23, 0.7)',
    borderRadius: 8,
    bottom: 6,
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: 11,
    left: 6,
    maxWidth: '85%',
    paddingHorizontal: 6,
    paddingVertical: 2,
    position: 'absolute',
  },
  groupTilePin: {
    backgroundColor: 'rgba(2, 8, 23, 0.7)',
    borderRadius: 12,
    padding: 5,
    position: 'absolute',
    right: 6,
    top: 6,
  },
  liveTopBar: {
    flexDirection: 'row',
    paddingHorizontal: 18,
    paddingTop: 14,
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    zIndex: 3,
  },
  sharedTopBar: { position: 'relative', paddingTop: 8, paddingBottom: 8, backgroundColor: '#020817' },
  sharedBody: { flex: 1, minHeight: 0 },
  sharedLandscapeBody: { flexDirection: 'row' },
  sharedWaiting: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  sharedBanner: { position: 'relative', top: undefined, marginVertical: 4 },
  sharedFooter: { position: 'relative', paddingTop: 4, backgroundColor: '#020817' },
  sharedLandscapeFooter: { width: 154, flexGrow: 0, flexShrink: 0, paddingHorizontal: 6 },
  sharedLandscapeStatus: { flexWrap: 'wrap', justifyContent: 'center', gap: 4, marginBottom: 4 },
  sharedLandscapeControlBar: { flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  sharedLandscapeControl: { width: 44, height: 44 },
  liveIdentity: {
    flex: 1,
    marginRight: 12,
  },
  liveBadge: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(239, 68, 68, 0.22)',
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  liveDot: {
    backgroundColor: '#EF4444',
    borderRadius: 4,
    height: 8,
    width: 8,
  },
  liveBadgeText: {
    color: '#FECACA',
    fontFamily: typography.bold,
    fontSize: 10,
    letterSpacing: 1,
  },
  liveTitle: {
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.lg,
    lineHeight: 26,
    marginTop: 8,
  },
  liveSubtitle: {
    color: '#CBD5E1',
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  liveProperty: {
    color: '#93C5FD',
    fontFamily: typography.medium,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  topButton: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 24,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  ringingBackButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#eff6ff',
    marginBottom: 8,
  },
  shareBanner: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    position: 'absolute',
    top: 150,
    zIndex: 4,
  },
  shareBannerText: {
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
  },
  shareCancelButton: {
    marginLeft: 4,
  },
  shareCancelText: {
    color: '#93C5FD',
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
  },
  liveFooter: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 18,
    paddingBottom: 6,
    zIndex: 3,
  },
  statusRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  statusText: {
    color: '#E2E8F0',
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  connectedCounter: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: 'rgba(2, 8, 23, 0.82)',
    borderColor: 'rgba(34, 197, 94, 0.85)',
    borderRadius: radius.pill,
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: 9,
    paddingHorizontal: 18,
    paddingVertical: 10,
    zIndex: 6,
  },
  connectedCounterAboveAvatar: {
    marginBottom: 20,
  },
  connectedCounterVideo: {
    position: 'absolute',
    top: 96,
  },
  connectedDot: {
    backgroundColor: '#22C55E',
    borderRadius: 5,
    height: 10,
    width: 10,
  },
  connectedCounterText: {
    color: colors.white,
    fontFamily: typography.bold,
    fontSize: 17,
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.4,
    lineHeight: 22,
  },
  routeButton: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  routeButtonText: {
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
  },
  participantsPage: { flex: 1, backgroundColor: '#0F172A', width: '100%' },
  panel: {
    backgroundColor: 'rgba(15, 23, 42, 0.94)',
    borderColor: 'rgba(148, 163, 184, 0.3)',
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 12,
    maxHeight: 320,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  panelTitle: {
    color: colors.white,
    fontFamily: typography.bold,
    fontSize: typeScale.xs,
    letterSpacing: 0.6,
    marginBottom: 10,
    textTransform: 'uppercase',
  },
  panelBody: {
    color: '#CBD5E1',
    fontFamily: typography.regular,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  participantRow: {
    alignItems: 'center',
    borderTopColor: 'rgba(148, 163, 184, 0.2)',
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 8,
  },
  participantAvatar: {
    alignItems: 'center',
    borderRadius: 17,
    height: 34,
    justifyContent: 'center',
    width: 34,
  },
  participantAvatarText: {
    color: colors.white,
    fontFamily: typography.bold,
    fontSize: 12,
  },
  participantDetails: {
    flex: 1,
  },
  participantName: {
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  participantMeta: {
    color: '#94A3B8',
    fontFamily: typography.regular,
    fontSize: 11,
    lineHeight: 16,
  },
  panelIconButton: {
    alignItems: 'center',
    backgroundColor: 'rgba(59, 130, 246, 0.85)',
    borderRadius: 12,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  removeIconButton: {
    backgroundColor: 'rgba(239, 68, 68, 0.85)',
  },
  addParticipantRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  addParticipantInput: {
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
    color: '#0F172A',
    flex: 1,
    fontFamily: typography.regular,
    fontSize: typeScale.sm,
    lineHeight: 20,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  addParticipantSubmit: {
    alignItems: 'center',
    backgroundColor: '#3B82F6',
    borderRadius: 10,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  addParticipantSubmitText: {
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
  },
  historyBlock: {
    borderTopColor: 'rgba(148, 163, 184, 0.2)',
    borderTopWidth: 1,
    marginTop: 12,
    paddingTop: 10,
  },
  historyRow: {
    borderTopColor: 'rgba(148, 163, 184, 0.16)',
    borderTopWidth: 1,
    marginTop: 8,
    paddingTop: 8,
  },
  historyAction: {
    color: '#E2E8F0',
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    textTransform: 'capitalize',
  },
  historyMeta: {
    color: '#94A3B8',
    fontFamily: typography.regular,
    fontSize: 11,
    lineHeight: 16,
  },
  routeRow: {
    alignItems: 'center',
    borderRadius: 12,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  routeRowSelected: {
    backgroundColor: 'rgba(59, 130, 246, 0.18)',
  },
  routeLabel: {
    color: '#E2E8F0',
    flex: 1,
    fontFamily: typography.regular,
    fontSize: typeScale.sm,
  },
  routeLabelSelected: {
    color: colors.white,
    fontFamily: typography.semibold,
  },
  controlBar: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  controlItem: {
    alignItems: 'center',
    minWidth: 52,
    position: 'relative',
  },
  controlCircle: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderRadius: 30,
    height: 58,
    justifyContent: 'center',
    width: 58,
  },
  controlCircleOff: {
    backgroundColor: 'rgba(148, 163, 184, 0.35)',
  },
  controlCircleDanger: {
    backgroundColor: colors.danger,
  },
  controlCircleDisabled: {
    opacity: 0.5,
  },
  controlLabel: {
    color: '#CBD5E1',
    fontFamily: typography.medium,
    fontSize: 10,
    lineHeight: 14,
    marginTop: 5,
    maxWidth: 62,
    textAlign: 'center',
  },
  controlBadge: {
    backgroundColor: colors.blue,
    borderRadius: 10,
    left: 38,
    minWidth: 18,
    paddingHorizontal: 4,
    paddingVertical: 1,
    position: 'absolute',
    top: -4,
  },
  controlBadgeText: {
    color: colors.white,
    fontFamily: typography.bold,
    fontSize: 9,
    textAlign: 'center',
  },
  cardBody: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 24,
    width: '100%',
  },
  identityAvatar: {
    marginBottom: 16,
  },
  eyebrow: {
    color: colors.blue,
    fontFamily: typography.bold,
    fontSize: typeScale.xs,
    letterSpacing: 0.8,
    lineHeight: 18,
    marginTop: 18,
    textTransform: 'uppercase',
  },
  title: {
    color: colors.ink,
    fontFamily: typography.semibold,
    fontSize: typeScale.xl,
    lineHeight: 32,
    marginTop: 6,
    textAlign: 'center',
  },
  subtitle: {
    color: colors.text,
    fontFamily: typography.regular,
    fontSize: typeScale.reading,
    lineHeight: 22,
    marginTop: 8,
    textAlign: 'center',
  },
  propertyText: {
    color: colors.muted,
    fontFamily: typography.semibold,
    fontSize: typeScale.xs,
    lineHeight: 18,
    marginTop: 7,
    textAlign: 'center',
  },
  actions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 18,
    justifyContent: 'center',
    marginTop: 22,
  },
  roundButton: {
    alignItems: 'center',
    borderRadius: 30,
    height: 60,
    justifyContent: 'center',
    width: 60,
  },
  rejectButton: {
    backgroundColor: colors.danger,
  },
  acceptButton: {
    backgroundColor: colors.success,
  },
  endButton: {
    alignItems: 'center',
    backgroundColor: colors.danger,
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minWidth: 170,
    paddingHorizontal: 18,
    paddingVertical: 13,
  },
  rejectWideButton: {
    backgroundColor: colors.navy,
  },
  endButtonText: {
    color: colors.white,
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
  closeButton: {
    backgroundColor: colors.surfaceBlue,
    borderRadius: radius.pill,
    marginTop: 20,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  closeButtonText: {
    color: colors.blue,
    fontFamily: typography.semibold,
    fontSize: typeScale.sm,
    lineHeight: 20,
  },
});

export default NativeCallOverlay;
