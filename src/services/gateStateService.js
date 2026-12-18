import AsyncStorage from '@react-native-async-storage/async-storage';
import { applyGateChange, hasPendingGate } from './gateState.cjs';

// Persisted compulsory-gate record, one per account. Written the moment
// the server (or the account's own flags) says a gate is required and
// removed only when the server confirms completion, so backgrounding the
// app, Android/iOS killing the process, or a failed status re-check can
// never make the gate disappear. storageService.clearAll() removes these
// keys on sign-out.
const gateKey = (userId) =>
  userId == null ? null : `rentalhub.pendingGate.v1:${encodeURIComponent(String(userId))}`;

export const gateStateService = {
  async get(userId) {
    const key = gateKey(userId);
    if (!key) return {};
    try {
      const raw = await AsyncStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  },

  async set(userId, type, detail) {
    const key = gateKey(userId);
    if (!key) return;
    try {
      const current = await gateStateService.get(userId);
      await AsyncStorage.setItem(key, JSON.stringify(applyGateChange(current, type, true, detail)));
    } catch {
      // Best-effort persistence; the in-session gate UI still applies.
    }
  },

  async clear(userId, type) {
    const key = gateKey(userId);
    if (!key) return;
    try {
      const current = await gateStateService.get(userId);
      if (!hasPendingGate(current, type)) return;
      await AsyncStorage.setItem(key, JSON.stringify(applyGateChange(current, type, false)));
    } catch {
      // A stale record only re-asserts a gate the server can clear again.
    }
  },

  async has(userId, type) {
    return hasPendingGate(await gateStateService.get(userId), type);
  },
};
