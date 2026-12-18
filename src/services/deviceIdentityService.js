import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Stable per-install device identity for multi-device call ownership.
// Persisted in AsyncStorage so the same phone/tablet keeps the same
// deviceId across app restarts and socket reconnects; a reinstall is a
// new device, which is the correct first-answer-wins semantics.
const DEVICE_ID_KEY = 'rentalhub_call_device_id_v1';

let cachedDeviceId = null;
let pendingDeviceId = null;

const generateDeviceId = () => {
  const random = () => Math.floor(Math.random() * 0xffffffff).toString(36);
  return [
    'mobile',
    Platform.OS || 'device',
    Date.now().toString(36),
    random(),
    random(),
    random(),
  ].join('-');
};

export const getDeviceId = async () => {
  if (cachedDeviceId) return cachedDeviceId;
  if (!pendingDeviceId) {
    pendingDeviceId = (async () => {
      try {
        const stored = await AsyncStorage.getItem(DEVICE_ID_KEY);
        if (stored && String(stored).trim()) {
          cachedDeviceId = String(stored).trim();
          return cachedDeviceId;
        }
      } catch (_error) {
        // Storage unavailable: fall through and mint an id for this session.
      }
      cachedDeviceId = generateDeviceId();
      try {
        await AsyncStorage.setItem(DEVICE_ID_KEY, cachedDeviceId);
      } catch (_error) {
        // Keep the in-memory id; it stays stable for this app session.
      }
      return cachedDeviceId;
    })().finally(() => {
      pendingDeviceId = null;
    });
  }
  return pendingDeviceId;
};

export const peekDeviceId = () => cachedDeviceId;

export default { getDeviceId, peekDeviceId };
