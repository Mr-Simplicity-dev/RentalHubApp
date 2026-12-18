import AsyncStorage from '@react-native-async-storage/async-storage';
import { storageService } from './storageService';

// Offline dashboard snapshots (audit item 1).
//
// Every snapshot is keyed by BOTH the signed-in user id and their role, so a
// different account — or the same account after a role change / impersonation
// — can never be shown another role's dashboard data. Snapshots are a
// last-known-good copy for display while offline or while a silent refresh
// runs; they are never a substitute for the server response, and callers must
// label them with `savedAt` when a refresh has not succeeded yet.
//
// Wallet balances, withdrawal history, referral links and paid-property
// locations/addresses are deliberately NOT
// stored here: money figures must come from the server or show as unknown
// ('—'), never as a stale or invented number.

const SNAPSHOT_VERSION = 1;
const KEY_PREFIX = 'rentalhub.dashboardSnapshot.v1';
const MAX_SNAPSHOT_BYTES = 256 * 1024;
// Aligned with the 7-day session: older snapshots are not shown as current.
const MAX_SNAPSHOT_AGE_MS = 7 * 24 * 60 * 60 * 1000;

// Money, payment and precise-location fields are stripped from every
// snapshot, including when they arrive nested inside a dashboard/stats
// payload. Offline screens must show those figures as unknown ('—' with a
// Last updated label), never as a stale or invented number.
const SENSITIVE_KEY_PATTERN =
  /(wallet|balance|withdraw|payment|transaction|password|token|secret|otp|mfa|referral|paid_property|location|address|latitude|longitude)/i;
export const sanitizeDashboardSnapshotData = (value) => {
  if (Array.isArray(value)) return value.map(sanitizeDashboardSnapshotData);
  if (!value || typeof value !== 'object') return value;
  const result = {};
  Object.entries(value).forEach(([key, entry]) => {
    if (SENSITIVE_KEY_PATTERN.test(key)) return;
    result[key] = sanitizeDashboardSnapshotData(entry);
  });
  return result;
};

const normalizeRole = (role) => String(role || '').trim().toLowerCase();

export const dashboardSnapshotKey = (userId, role, scope = 'dashboard') => {
  if (userId == null || userId === '' || !normalizeRole(role)) return null;
  return [
    KEY_PREFIX,
    encodeURIComponent(String(userId)),
    encodeURIComponent(normalizeRole(role)),
    encodeURIComponent(String(scope || 'dashboard')),
  ].join(':');
};

const isPlainObject = (value) =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/**
 * Load a snapshot. Returns `{ data, savedAt }` or null when there is no
 * snapshot for exactly this user + role + scope, or it is unreadable.
 */
export const loadDashboardSnapshot = async ({ userId, role, scope } = {}) => {
  const key = dashboardSnapshotKey(userId, role, scope);
  if (!key) return null;
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const savedAtMs = Date.parse(parsed?.savedAt || '');
    if (
      !isPlainObject(parsed) ||
      parsed.version !== SNAPSHOT_VERSION ||
      String(parsed.userId) !== String(userId) ||
      normalizeRole(parsed.role) !== normalizeRole(role) ||
      !isPlainObject(parsed.data) ||
      !Number.isFinite(savedAtMs) ||
      Date.now() - savedAtMs > MAX_SNAPSHOT_AGE_MS
    ) {
      return null;
    }
    return { data: parsed.data, savedAt: parsed.savedAt || null };
  } catch {
    return null;
  }
};

/**
 * Save a snapshot. `data` must be JSON-serializable plain data (the parsed
 * API payloads). Returns the savedAt ISO string, or null if not saved.
 */
export const saveDashboardSnapshot = async ({ userId, role, scope, data } = {}) => {
  const key = dashboardSnapshotKey(userId, role, scope);
  if (!key || !isPlainObject(data)) return null;
  try {
    const savedAt = new Date().toISOString();
    const raw = JSON.stringify({
      version: SNAPSHOT_VERSION,
      userId: String(userId),
      role: normalizeRole(role),
      savedAt,
      data: sanitizeDashboardSnapshotData(data),
    });
    if (raw.length > MAX_SNAPSHOT_BYTES) return null;
    await AsyncStorage.setItem(key, raw);
    return savedAt;
  } catch {
    return null;
  }
};

export const clearDashboardSnapshot = async ({ userId, role, scope } = {}) => {
  const key = dashboardSnapshotKey(userId, role, scope);
  if (!key) return;
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    // Best-effort cleanup only.
  }
};

// --- Per-endpoint snapshots for role dashboards -----------------------------
//
// Role dashboards (agent, admin, lawyer, financial, …) each fetch their own
// stats endpoints and cannot all be rewritten to hydrate from a screen-level
// snapshot at once. For those, api.js stores the last successful response of
// dashboard/stats-style GETs here and replays it ONLY when a later request
// fails with no server response at all (device offline / network error).
// A real server answer — including 401/403 — is never masked by a snapshot.

const CACHEABLE_GET_PATTERN =
  /\/(dashboard|stats|summary|overview)(\/|$|\?)/i;
const NEVER_CACHE_PATTERN =
  /(wallet|balance|withdraw|payment|transaction|password|token|secret|otp|2fa|mfa|location|address)/i;

export const isCacheableDashboardGet = (config = {}) => {
  const method = String(config.method || 'get').toLowerCase();
  const url = String(config.url || '');
  if (method !== 'get' || !url) return false;
  if (config.skipOfflineSnapshot || config.authCritical) return false;
  if (NEVER_CACHE_PATTERN.test(url)) return false;
  return CACHEABLE_GET_PATTERN.test(url);
};

const endpointScope = (config = {}) => {
  const url = String(config.url || '').split('?')[0];
  let params = '';
  try {
    params = config.params ? JSON.stringify(config.params) : '';
  } catch {
    params = '';
  }
  return `get:${url}${params ? `?${params}` : ''}`;
};

const currentIdentity = async () => {
  try {
    const user = await storageService.getUser();
    if (!user?.id || !user?.user_type) return null;
    return { userId: user.id, role: user.user_type };
  } catch {
    return null;
  }
};

/** Store a successful dashboard-style GET response for offline replay. */
export const rememberDashboardResponse = async (config, data) => {
  if (!isCacheableDashboardGet(config) || !isPlainObject(data)) return null;
  const identity = await currentIdentity();
  if (!identity) return null;
  return saveDashboardSnapshot({
    ...identity,
    scope: endpointScope(config),
    data: { responseData: data },
  });
};

/**
 * Return `{ data, savedAt }` for a failed dashboard-style GET, or null.
 * Callers must only use this when the failure had no server response.
 */
export const recallDashboardResponse = async (config) => {
  if (!isCacheableDashboardGet(config)) return null;
  const identity = await currentIdentity();
  if (!identity) return null;
  const snapshot = await loadDashboardSnapshot({
    ...identity,
    scope: endpointScope(config),
  });
  if (!snapshot?.data?.responseData) return null;
  return { data: snapshot.data.responseData, savedAt: snapshot.savedAt };
};
