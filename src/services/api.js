import { createMfaVerification } from './mfaVerification.cjs';
import { translateUi as ui } from '../i18n/interfaceRuntime.cjs';
import { Platform } from 'react-native';
import axios from 'axios';
import {
  markNetworkHealthy,
  markNetworkProblem,
} from './networkStatusService';
import { storageService } from './storageService';
import {
  recallDashboardResponse,
  rememberDashboardResponse,
} from './dashboardSnapshotService';
import { requestMfaCode, resetMfaAttempts } from './mfaPromptService';
import { gateStateService } from './gateStateService';
import { navigationRef } from '../navigation/navigationRef';
import Toast from 'react-native-toast-message';

const DEFAULT_LOCAL_API_BASE_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:5000/api' : 'http://localhost:5000/api';

const normalizeUrl = (value = '') => String(value).trim().replace(/\/+$/, '');

const isConfiguredApiUrl = (value) => {
  const normalized = normalizeUrl(value);
  return (
    normalized &&
    normalized !== '...' &&
    !normalized.includes('your-backend-url.com')
  );
};

const resolveDefaultApiBaseUrl = () => {
  if (__DEV__) return DEFAULT_LOCAL_API_BASE_URL;
  return 'https://rentalhub.com.ng/api';
};

let _apiBaseUrl;
try {
  const configuredApiBaseUrl =
    process.env.EXPO_PUBLIC_API_BASE_URL || process.env.API_BASE_URL;
  _apiBaseUrl = isConfiguredApiUrl(configuredApiBaseUrl)
    ? normalizeUrl(configuredApiBaseUrl)
    : resolveDefaultApiBaseUrl();
} catch (e) {
  console.error('[api]', e.message);
  _apiBaseUrl = '';
}
export const API_BASE_URL = _apiBaseUrl;

export const API_ORIGIN = API_BASE_URL.replace(/\/api$/i, '');

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    'X-RentalHub-Client': 'native',
  },
});

let onUnauthorized = null;
export const setOnUnauthorized = (callback) => {
  onUnauthorized = callback;
};

let sessionInvalidationPromise = null;

const invalidateNativeSession = async () => {
  if (sessionInvalidationPromise) {
    return sessionInvalidationPromise;
  }

  sessionInvalidationPromise = (async () => {
    try {
      if (typeof onUnauthorized === 'function') {
        await onUnauthorized();
        return;
      }
      await storageService.clearAll();
    } catch (err) {
      console.error('[api] session invalidation failed:', err);
      try { await storageService.clearAll(); } catch {}
    }
  })().finally(() => {
    sessionInvalidationPromise = null;
  });

  return sessionInvalidationPromise;
};

let isRefreshing = false;
let pendingRequests = [];

// The server answers 429 when a client hits its ceiling — without a visible
// warning the press just looks like a dead button.
let lastRateLimitNoticeAt = 0;
const showRateLimitNotice = (message) => {
  const now = Date.now();
  if (now - lastRateLimitNoticeAt < 4000) return;
  lastRateLimitNoticeAt = now;
  Toast.show({
    type: 'info',
    text1: ui("Slow down a moment"),
    text2: message || ui("Too many requests. Please wait a moment and try again."),
  });
};

const isSessionValidationRequest = (config = {}) => {
  return Boolean(config.authCritical);
};

const shouldLogoutOnUnauthorized = (config = {}) => {
  return Boolean(config.logoutOnUnauthorized);
};

const isTerminalSessionError = (error) => {
  const status = error?.response?.status;
  // Audit item 5: a 403 is NOT a dead session. MFA enrolment/verification and
  // ordinary permission denials answer 403 while the session is still valid;
  // only a 401 (or a 400 invalid-grant answer from the refresh endpoint
  // itself, the sole caller of this check) ends the session.
  return (
    error?.code === 'AUTH_SESSION_MISSING' ||
    status === 400 ||
    status === 401
  );
};

const isRefreshRequest = (config = {}) => String(config.url || '').includes('/auth/refresh-token');

const isAuthEntryRequest = (config = {}) =>
  /\/auth\/(login|register|forgot-password|reset-password|verify-email|send-phone-otp|verify-phone)(?:$|[?#/])/i
    .test(String(config.url || ''));

const setRequestAuthHeader = (config, token) => {
  config.headers = {
    ...(config.headers || {}),
    Authorization: `Bearer ${token}`,
    'X-RentalHub-Client': 'native',
  };
};

const rejectPendingRequests = (error) => {
  pendingRequests.forEach(({ reject }) => reject(error));
  pendingRequests = [];
};

const resolvePendingRequests = (token) => {
  pendingRequests.forEach(({ resolve }) => resolve(token));
  pendingRequests = [];
};

const refreshNativeSession = async () => {
  const sessionToken = await storageService.getSessionToken();

  if (!sessionToken) {
    const error = new Error('No native session token available.');
    error.code = 'AUTH_SESSION_MISSING';
    throw error;
  }

  const response = await axios.post(
    `${API_BASE_URL}/auth/refresh-token`,
    { session_token: sessionToken },
    {
      headers: {
        'Content-Type': 'application/json',
        'X-RentalHub-Client': 'native',
      },
      timeout: 30000,
    }
  );

  const payload = response.data?.data || {};
  if (!response.data?.success || !payload.token) {
    throw new Error(response.data?.message || 'Native session refresh failed.');
  }

  await storageService.saveToken(payload.token);
  await storageService.saveSessionToken(payload.session_token);
  const csrfToken = payload.csrf_token || payload.csrfToken;
  if (csrfToken) {
    await storageService.setCsrfToken(csrfToken);
  }
  return payload.token;
};

const mfaVerification = createMfaVerification({
  requestCode: requestMfaCode,
  verify: code => api.post('/auth/2fa/verify', { code }),
});

// Persist the MFA gate before prompting and clear it only after the
// server accepts a code, so backgrounding/process death mid-challenge
// re-prompts on return (GateGuard) instead of dropping the gate.
const persistMfaGate = async (type) => {
  try {
    const currentUser = await storageService.getUser();
    if (currentUser?.id) await gateStateService.set(currentUser.id, type);
  } catch {}
};
const clearMfaGate = async (type) => {
  try {
    const currentUser = await storageService.getUser();
    if (currentUser?.id) await gateStateService.clear(currentUser.id, type);
  } catch {}
};
export const ensureMfaVerified = async () => {
  await persistMfaGate('mfa');
  await mfaVerification.ensure(mfaVerification.generation(), '');
  await clearMfaGate('mfa');
};

api.interceptors.request.use(
  async (config) => {
    config.mfaGeneration = mfaVerification.generation();
    if (config.skipAuth) {
      if (typeof config.headers?.delete === 'function') {
        config.headers.delete('Authorization');
      } else {
        delete config.headers.Authorization;
        delete config.headers.authorization;
      }
    } else {
      const token = await storageService.getToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
        config.__authToken = token;
      }
    }

    // CSRF double-submit: state-changing requests must carry the X-CSRF-Token
    // header once the app holds the cookie-based session from login/refresh.
    const method = String(config.method || '').toUpperCase();
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      const csrfToken = await storageService.getCsrfToken();
      if (csrfToken) {
        config.headers['X-CSRF-Token'] = csrfToken;
      }
    }

    config.headers['X-RentalHub-Client'] = 'native';

    // Uploads are exempt from the default timeout: a large file on slow
    // mobile data can legitimately take minutes, and XHR timeouts count
    // the upload too.
    if (config.data && typeof FormData !== 'undefined' && config.data instanceof FormData) {
      config.timeout = 0;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => {
    markNetworkHealthy();
    if (response.config?.mfaAttempts) resetMfaAttempts();
    // Audit item 1: remember last-known-good dashboard/stats payloads
    // (per user + role) so role dashboards can show real data offline
    // instead of invented zeros. Fire-and-forget; never blocks the caller.
    if (!response.config?.__offlineSnapshot) {
      rememberDashboardResponse(response.config, response.data).catch(() => {});
    }
    return response;
  },
  async (error) => {
    markNetworkProblem(error);
    const originalRequest = error.config || {};

    if (error.response?.status === 429 && !originalRequest.suppressRateLimitNotice) {
      showRateLimitNotice(error.response.data?.message);
    }

    if (
      error.response?.status === 403 &&
      ['MFA_ENROLLMENT_REQUIRED', 'TOTP_NOT_ENABLED', 'TOTP_NOT_SETUP'].includes(
        error.response?.data?.code
      )
    ) {
      await persistMfaGate('mfa_enrollment');
      Toast.show({
        type: 'info',
        text1: ui("Two-factor authentication required"),
        text2:
          error.response?.data?.message ||
          ui("Enable two-factor authentication in Profile to continue."),
      });
      if (navigationRef.isReady()) {
        const routeNames = navigationRef.getRootState()?.routeNames || [];
        if (routeNames.includes('Profile')) {
          navigationRef.navigate('Profile');
        } else if (routeNames.includes('MainTabs')) {
          navigationRef.navigate('MainTabs', { screen: 'ProfileTab' });
        }
      }
      return Promise.reject(error);
    }

    if (
      error.response?.status === 403 &&
      error.response?.data?.code === 'MFA_REQUIRED'
    ) {
      const attempts = (originalRequest.mfaAttempts || 0) + 1;

      if (attempts > 3) {
        return Promise.reject(error);
      }

      try {
        await persistMfaGate('mfa');
        await mfaVerification.ensure(originalRequest.mfaGeneration || 0, error.response?.data?.message || '');
        await clearMfaGate('mfa');
        originalRequest.mfaAttempts = attempts;
        return api(originalRequest);
      } catch (promptError) {
        return Promise.reject(promptError);
      }
    }

    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.skipAuthRefresh &&
      !isRefreshRequest(originalRequest) &&
      !isAuthEntryRequest(originalRequest)
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingRequests.push({
            resolve: (token) => {
              originalRequest._retry = true;
              setRequestAuthHeader(originalRequest, token);
              resolve(api(originalRequest));
            },
            reject,
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const nextToken = await refreshNativeSession();
        resolvePendingRequests(nextToken);
        setRequestAuthHeader(originalRequest, nextToken);
        return api(originalRequest);
      } catch (refreshError) {
        markNetworkProblem(refreshError);
        if (refreshError?.response?.status === 429 && !originalRequest.suppressRateLimitNotice) {
          showRateLimitNotice(refreshError.response.data?.message);
        }
        const sessionIsInvalid = isTerminalSessionError(refreshError);

        if (sessionIsInvalid) {
          error.sessionInvalidated = true;
          refreshError.sessionInvalidated = true;
          await invalidateNativeSession();
        }

        rejectPendingRequests(refreshError);

        return Promise.reject(sessionIsInvalid ? error : refreshError);
      } finally {
        isRefreshing = false;
      }
    } else if (
      // Audit item 5: only a terminal 401 from a session-validation request
      // (e.g. /auth/me) signs the user out. A 403 — MFA required/enrolment
      // included, handled above — keeps the session; the MFA branch routes
      // to Profile so the user can complete verification there.
      error.response?.status === 401 &&
      isSessionValidationRequest(originalRequest) &&
      shouldLogoutOnUnauthorized(originalRequest)
    ) {
      error.sessionInvalidated = true;
      await invalidateNativeSession();
    }

    // Audit item 1: no server response at all (offline / network error) on a
    // dashboard-style GET replays the per-user+role snapshot instead of
    // failing into a spinner-then-zeros screen. Any real server answer,
    // including 401/403/429, is returned as-is above and never masked.
    if (!error.response && !originalRequest.__offlineSnapshot) {
      const snapshot = await recallDashboardResponse(originalRequest).catch(
        () => null
      );
      if (snapshot) {
        return {
          data: snapshot.data,
          status: 200,
          statusText: 'OK (offline snapshot)',
          headers: {},
          config: { ...originalRequest, __offlineSnapshot: true },
          __offlineSnapshot: true,
          __offlineSnapshotSavedAt: snapshot.savedAt,
        };
      }
    }
    return Promise.reject(error);
  }
);

export default api;
