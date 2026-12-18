import { AppState, NativeEventEmitter, NativeModules } from 'react-native';

const Native = NativeModules.RentalHubAudioRoute || null;
const emitter = Native ? new NativeEventEmitter(Native) : null;
export const AUDIO_ROUTE_EVENT = 'RentalHubAudioRouteChanged';
export const CALL_INTERRUPTION_EVENT = 'RentalHubCallInterruption';
export const setCallMediaTracks = (audioId, cameraId, screenId) => {
  try { Native?.setCallMediaTracks?.(audioId || '', cameraId || '', screenId || ''); } catch (_error) {}
};

export const watchCallInterruptions = (handler) => {
  if (!emitter || !Native?.watchCallInterruptions) return () => {};
  let active = true;
  const deliver = state => { if (active && ['idle', 'ringing', 'held'].includes(state)) handler(state); };
  const subscription = emitter.addListener(CALL_INTERRUPTION_EVENT, deliver);
  const refresh = () => Promise.resolve(Native.watchCallInterruptions(true)).then(deliver).catch(() => {});
  refresh();
  const foreground = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
  return () => {
    active = false;
    subscription.remove();
    foreground.remove();
    Promise.resolve(Native.watchCallInterruptions(false)).catch(() => {});
  };
};

export const isAudioRouteSupported = () => Boolean(Native?.setRoute);
export const prepareVoiceAudio = async () => {
  if (!Native?.prepareVoiceAudio) return false;
  try { return await Native.prepareVoiceAudio(); } catch (_error) { return false; }
};

export const subscribeAudioRouteChanges = (handler) => {
  if (!emitter || typeof handler !== 'function') return () => {};
  const subscription = emitter.addListener(AUDIO_ROUTE_EVENT, handler);
  return () => subscription.remove();
};

export const getAudioRouteState = async () => {
  if (!Native?.getState) return { route: 'unknown', available: [], supported: false };
  try {
    const state = await Native.getState();
    return {
      route: state?.route || 'unknown',
      available: Array.isArray(state?.available) ? state.available : [],
      supported: state?.supported !== false,
    };
  } catch (_error) {
    return { route: 'unknown', available: [], supported: false };
  }
};

export const setAudioRoute = async (route) => {
  if (!Native?.setRoute) throw new Error('AUDIO_ROUTE_UNSUPPORTED');
  const state = await Native.setRoute(route);
  return {
    route: state?.route || route,
    available: Array.isArray(state?.available) ? state.available : [],
    supported: state?.supported !== false,
  };
};

// Video-only screen keep-awake. Audio calls must never hold this: the
// screen may dim/off on earpiece or loudspeaker while the mic continues.
export const setVideoScreenAwake = (enabled) => {
  try { Native?.setVideoScreenAwake?.(Boolean(enabled)); } catch (_error) {}
};

export const restoreAudioRoute = async () => {
  if (!Native?.restore) return;
  try { await Native.restore(); } catch (_error) {}
};

export default {
  AUDIO_ROUTE_EVENT,
  getAudioRouteState,
  isAudioRouteSupported,
  restoreAudioRoute,
  prepareVoiceAudio,
  setAudioRoute,
  setVideoScreenAwake,
  subscribeAudioRouteChanges,
};
