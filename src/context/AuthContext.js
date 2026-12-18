import {AppState} from 'react-native';
import {announceRegistrationEmail} from '../utils/registrationEmailNotice';
import { translateUi as ui } from '../i18n/interfaceRuntime.cjs';
import useInterfaceLanguage from '../i18n/useInterfaceLanguage';
import React, { createContext, useState, useEffect, useMemo, useRef } from 'react';
import { authService } from '../services/authService';
import { biometricService } from '../services/biometricService';
import { storageService } from '../services/storageService';
import { unregisterPushDevice } from '../services/pushNotificationService';
import { setOnUnauthorized } from '../services/api';
import { subscribeNetworkStatus } from '../services/networkStatusService';
import { gateStateService } from '../services/gateStateService';

export const AuthContext = createContext();

// A partial user payload (profile save, /auth/me refresh) must never wipe
// the role or avatar fields it simply did not return. Only same-account
// merges are protected; a different account replaces wholesale.
const PROTECTED_USER_FIELDS = [
  'user_type',
  'passport_photo_url',
  'passport_photo',
  'live_photo_url',
  'profile_photo_url',
  'profile_photo',
  'avatar_url',
  'avatar',
  'photo_url',
  'photo',
  'picture_url',
  'image_url',
  // Gate fields: a partial /auth/me payload must never wipe the flags
  // that keep the NIN / registration-payment / 2FA gates on screen.
  'identity_document_type',
  'identity_verified',
  'nin',
  'nin_verified',
  'registration_payment_required',
  'totp_enabled',
  'two_factor_enabled',
];
export const mergeUserPreservingIdentity = (current, next) => {
  if (!next || typeof next !== 'object') return current;
  if (!current || (next.id != null && String(next.id) !== String(current.id))) return next;
  const merged = { ...current, ...next };
  PROTECTED_USER_FIELDS.forEach((field) => {
    if ((merged[field] == null || merged[field] === '') && current[field]) {
      merged[field] = current[field];
    }
  });
  return merged;
};

export const AuthProvider = ({ children }) => {
  useInterfaceLanguage();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isImpersonating, setIsImpersonating] = useState(false);
  const userRef = useRef(null);
  userRef.current = user;

  useEffect(() => {
    if (!user?.id) return;
    let active = true, inFlight = false;
    const refreshCurrentUser = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const latest = await authService.getCurrentUser();
        if (active && latest?.success && latest.data) {
          const merged = mergeUserPreservingIdentity(userRef.current, latest.data);
          // Skip no-change refreshes: this runs on every foregrounding, and
          // a fresh user object each time re-rendered the whole tree and
          // re-fired user-dependent dashboard effects.
          const current = userRef.current;
          const unchanged = current
            && Object.keys(merged).length === Object.keys(current).length
            && Object.keys(merged).every((key) => merged[key] === current[key]);
          if (!unchanged) {
            setUser(merged);
            await storageService.saveUser(merged);
          }
        }
      } catch (error) {
        // An MFA 403 on foreground refresh means the gate is still owed:
        // persist it so GateGuard re-prompts instead of the refresh
        // silently swallowing the challenge.
        if (/MFA|TOTP/i.test(String(error?.response?.data?.code || ''))) {
          const code = String(error.response.data.code);
          gateStateService.set(
            userRef.current?.id,
            /ENROLLMENT|NOT_ENABLED|NOT_SETUP/.test(code) ? 'mfa_enrollment' : 'mfa'
          ).catch(() => {});
        }
        // Audit item 5: only a terminal 401 ends the session here (api.js
        // has already invalidated it in that case). A 403 — MFA required /
        // enrolment included — and any network error keep the cached user
        // signed in; api.js routes MFA 403s to Profile.
        if (active && error?.response?.status === 401 && !error?.sessionInvalidated) {
          await clearLocalSessionRef.current?.();
        }
      } finally {inFlight = false;}
    };
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') refreshCurrentUser();
    });
    // Audit item 4: refresh on offline -> online, not only on foregrounding.
    // subscribeNetworkStatus fires immediately with the current snapshot, so
    // only a genuine false -> true transition counts as a reconnect.
    let wasOnline = null;
    const unsubscribeNetwork = subscribeNetworkStatus(status => {
      const online = Boolean(status?.online);
      const reconnected = wasOnline === false && online;
      wasOnline = online;
      if (reconnected) refreshCurrentUser();
    });
    return () => {active = false; listener.remove(); unsubscribeNetwork();};
  }, [user?.id]);

  const logoutRef = useRef();
  const clearLocalSessionRef = useRef();
  const restoreOriginalSessionRef = useRef();
  const initAuthPromiseRef = useRef(null);

  useEffect(() => {
    setOnUnauthorized(() => clearLocalSessionRef.current?.());
    initAuth();
    return () => setOnUnauthorized(null);
  }, []);

  const initAuth = async () => {
    if (initAuthPromiseRef.current) {
      return initAuthPromiseRef.current;
    }

    initAuthPromiseRef.current = (async () => {
    try {
      const originalSession = await storageService.getImpersonationSession();
      const hasImpersonationSession = Boolean(
        originalSession?.token &&
        originalSession?.sessionToken &&
        originalSession?.user
      );
      setIsImpersonating(hasImpersonationSession);

      const biometricStatus = hasImpersonationSession
        ? { enabled: false }
        : await biometricService.getStatus();

      if (biometricStatus.enabled) {
        const biometricResult = await biometricService.unlockSession();

        if (!biometricResult.success) {
          setUser(null);
          setIsAuthenticated(false);
          return;
        }

        await authService.hydrateSession(biometricResult.data);
      }

      // Offline-first startup: a cached user with a locally unexpired
      // access/session token sees their logged-in dashboard immediately
      // instead of waiting on the splash screen for a network check that
      // can take the full API timeout with data off. Verification below
      // still runs in the background: only a terminal 401 clears the
      // session (a 403, MFA included, keeps it — audit item 5), while a
      // network error keeps the cached dashboard and the AppState/network
      // refresh updates it when data returns.
      const [cachedUser, hasUsableLocalSession] = await Promise.all([
        storageService.getUser(),
        authService.hasLocallyUsableSession(),
      ]);
      if (cachedUser && hasUsableLocalSession) {
        setUser(cachedUser);
        setIsAuthenticated(true);
        setLoading(false);
      }

      const isAuth = await authService.isAuthenticated();
      if (!isAuth) {
        await clearLocalSessionRef.current?.();
        return;
      }

      try {
        const response = await authService.getCurrentUser();
        if (response.success && response.data) {
          const cached = await storageService.getUser().catch(() => null);
          setUser(mergeUserPreservingIdentity(cached, response.data));
          setIsAuthenticated(true);
        } else if (/MFA|TOTP/i.test(String(response?.code || ''))) {
          // MFA gate answered without an HTTP error: keep the session,
          // persist the gate, and let GateGuard resume verification
          // instead of the cached dashboard quietly bypassing it.
          const userData = await storageService.getUser();
          if (userData?.id) {
            gateStateService.set(
              userData.id,
              /ENROLLMENT|NOT_ENABLED|NOT_SETUP/i.test(String(response.code))
                ? 'mfa_enrollment'
                : 'mfa'
            ).catch(() => {});
          }
          if (userData) setUser(userData);
          setIsAuthenticated(true);
        } else {
          await clearLocalSessionRef.current?.();
        }
      } catch (error) {
        if (error?.sessionInvalidated) {
          return;
        }

        if (error?.response?.status === 401) {
          // Only a terminal 401 signs out. A 403 (MFA required/enrolment or
          // a permission denial) falls through to the cached-session branch
          // below so the user stays signed in and can finish MFA in Profile
          // (api.js already routes MFA 403s there).
          await clearLocalSessionRef.current?.();
        } else {
          const userData = await storageService.getUser();
          const hasUsableLocalSession = await authService.hasLocallyUsableSession();
          if (userData && hasUsableLocalSession) {
            setUser(userData);
            setIsAuthenticated(true);
          } else {
            await clearLocalSessionRef.current?.();
          }
        }
      }
    } catch (error) {
      console.error('Auth initialization error:', error);
      const fallbackUser = await storageService.getUser();
      const hasUsableLocalSession = await authService.hasLocallyUsableSession();
      if (fallbackUser && hasUsableLocalSession) {
        setUser(fallbackUser);
        setIsAuthenticated(true);
      } else {
        await clearLocalSessionRef.current?.();
      }
    } finally {
      setLoading(false);
    }
    })();
    return initAuthPromiseRef.current.finally(() => {
      initAuthPromiseRef.current = null;
    });
  };

  const login = async (email, password, turnstileToken) => {
    const response = await authService.login(email, password, turnstileToken);
    if (response.success) {
      if (!response.data?.token || !response.data?.user) {
        throw new Error('Login succeeded but the server did not return a complete mobile session.');
      }
      await storageService.clearImpersonationSession();
      await authService.hydrateSession(response.data);
      setUser(response.data.user);
      setIsAuthenticated(true);
      setIsImpersonating(false);
    }
    return response;
  };

  const register = async (userData, turnstileToken) => {
    const response = await authService.register(userData, turnstileToken);
    if (response.success) announceRegistrationEmail(response.data);
    if (response.success) {
      await storageService.clearImpersonationSession();
      setUser(response.data.user);
      setIsAuthenticated(true);
      setIsImpersonating(false);
    }
    return response;
  };

  const restoreOriginalSession = async () => {
    const originalSession = await storageService.getImpersonationSession();
    if (
      !originalSession?.token ||
      !originalSession?.sessionToken ||
      !originalSession?.user
    ) {
      await storageService.clearImpersonationSession();
      setIsImpersonating(false);
      return false;
    }

    await authService.hydrateSession({
      token: originalSession.token,
      session_token: originalSession.sessionToken,
      user: originalSession.user,
    });
    await storageService.clearImpersonationSession();
    setUser(originalSession.user);
    setIsAuthenticated(true);
    setIsImpersonating(false);
    return true;
  };

  const clearLocalSession = async ({ restoreImpersonation = true } = {}) => {
    if (
      restoreImpersonation &&
      await restoreOriginalSessionRef.current?.()
    ) {
      return;
    }

    // Tell the app you are signed out FIRST so the UI always returns to Welcome.
    // Wiping the stored credentials used to run before this, so a slow or stuck
    // secure-storage call left the screen unchanged and logout looked broken.
    setUser(null);
    setIsAuthenticated(false);
    setIsImpersonating(false);

    try {
      await storageService.clearAll();
    } catch (e) {
      console.error('[AuthContext] clearAll failed:', e);
    }
    try {
      await biometricService.clearStoredSession();
    } catch (e) {
      console.error('[AuthContext] clearStoredSession failed:', e);
    }
  };

  const logout = async () => {
    // Local sign-out must ALWAYS complete, even with no connection. Capture the
    // token first so the best-effort server logout can still authenticate, fire
    // the network calls WITHOUT awaiting them (never queued, never retried, no
    // offline toast), then clear the local session immediately.
    let token = null;
    try {
      token = await storageService.getToken();
    } catch (e) {
      token = null;
    }

    unregisterPushDevice().catch(() => {});
    authService.logout({ token }).catch(() => {});

    await clearLocalSession({ restoreImpersonation: false });
  };
  logoutRef.current = logout;
  clearLocalSessionRef.current = clearLocalSession;
  restoreOriginalSessionRef.current = restoreOriginalSession;

  const establishSession = async (sessionData) => {
    announceRegistrationEmail(sessionData);
    await authService.hydrateSession(sessionData);
    setUser(sessionData?.user || null);
    setIsAuthenticated(Boolean(sessionData?.token && sessionData?.user));
  };

  const beginImpersonation = async (sessionData) => {
    if (!sessionData?.token || !sessionData?.user) {
      throw new Error('The server did not return a complete impersonation session.');
    }

    if (String(user?.user_type || '').toLowerCase() !== 'super_admin') {
      throw new Error('Only a signed-in super admin can start impersonation.');
    }

    const existingOriginal = await storageService.getImpersonationSession();
    if (existingOriginal) {
      throw new Error('Exit the current impersonated admin before switching again.');
    }

    const [token, sessionToken, storedUser] = await Promise.all([
      storageService.getToken(),
      storageService.getSessionToken(),
      storageService.getUser(),
    ]);
    const originalUser = storedUser || user;

    if (!token || !sessionToken || !originalUser) {
      throw new Error(
        'Your super-admin session cannot be safely restored. Please sign in again before impersonating.'
      );
    }

    const originalSession = { token, sessionToken, user: originalUser };
    await storageService.saveImpersonationSession(originalSession);

    try {
      // The temporary impersonation token deliberately has no refresh token.
      // Removing the original refresh token prevents privilege crossover.
      await storageService.clearSessionToken();
      await authService.hydrateSession({
        token: sessionData.token,
        user: sessionData.user,
      });
      setUser(sessionData.user);
      setIsAuthenticated(true);
      setIsImpersonating(true);
    } catch (error) {
      await authService.hydrateSession({
        token,
        session_token: sessionToken,
        user: originalUser,
      });
      await storageService.clearImpersonationSession();
      setUser(originalUser);
      setIsAuthenticated(true);
      setIsImpersonating(false);
      throw error;
    }
  };

  const exitImpersonation = async () => {
    const restored = await restoreOriginalSession();
    if (!restored) {
      throw new Error('The original super-admin session is no longer available.');
    }
    return true;
  };

  const loginWithBiometrics = async () => {
    const biometricResult = await biometricService.unlockSession();

    if (!biometricResult.success) {
      return biometricResult;
    }

    try {
      await authService.hydrateSession(biometricResult.data);
      const response = await authService.getCurrentUser();

      if (!response.success) {
        throw new Error(response.message || 'Biometric login failed.');
      }

      setUser(response.data);
      setIsAuthenticated(true);
      await storageService.clearImpersonationSession();
      setIsImpersonating(false);

      return {
        success: true,
        data: response.data,
        label: biometricResult.label,
      };
    } catch (error) {
      if (error?.response?.status === 401) {
        await biometricService.clearStoredSession();
      }

      return {
        success: false,
        message:
          error?.response?.status === 401
            ? ui("Saved biometric login is no longer valid. Please sign in with your password again.")
            : error?.response?.data?.message || ui("Biometric login failed. Please try again."),
      };
    }
  };

  const updateUser = async (userData) => {
    const merged = mergeUserPreservingIdentity(userRef.current, userData);
    setUser(merged);
    await storageService.saveUser(merged);
  };

  const hasRole = (...roles) => roles.includes(user?.user_type);

  // Memoised so provider re-renders do not cascade to every consumer.
  // (The action functions close over current state/refs; they are recreated
  // each render, so they are intentionally not memo dependencies — the
  // value identity only needs to change when the session state does.)
  const value = useMemo(() => ({
    user,
    isAuthenticated,
    loading,
    login,
    register,
    logout,
    establishSession,
    beginImpersonation,
    exitImpersonation,
    isImpersonating,
    loginWithBiometrics,
    updateUser,
    hasRole,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [user, isAuthenticated, loading, isImpersonating]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
