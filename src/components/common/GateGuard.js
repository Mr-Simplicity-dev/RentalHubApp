import React, { useContext, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { AuthContext } from '../../context/AuthContext';
import { navigationRef } from '../../navigation/navigationRef';
import { surveyService } from '../../services/surveyService';
import { authService } from '../../services/authService';
import { gateStateService } from '../../services/gateStateService';
import { surveyGateRequired, surveyGateSignature } from '../../services/gateState.cjs';
import { getMfaState } from '../../services/mfaPromptService';
import { ensureMfaVerified } from '../../services/api';

// Re-asserts compulsory gates on cold start and on every return to the
// foreground. Before this, each gate lived only in memory (the MFA
// pending promise), in a one-shot dashboard ref (survey), or in cached
// user fields a partial refresh could wipe (NIN) — so backgrounding the
// app (especially when the OS then killed the process) dropped the gate
// and landed the user on the dashboard. A gate is now persisted when the
// server requires it and cleared only on server-confirmed completion;
// this guard resumes the user at the gate until then.
const GateGuard = () => {
  const { isAuthenticated, user } = useContext(AuthContext);
  const checkingRef = useRef(false);
  const userId = user?.id;
  const userType = String(user?.user_type || '').trim().toLowerCase();

  useEffect(() => {
    if (!isAuthenticated || !userId) return undefined;
    let cancelled = false;

    const currentRouteName = () => {
      try {
        return navigationRef.isReady() ? navigationRef.getCurrentRoute()?.name : null;
      } catch {
        return null;
      }
    };

    // The navigator may not be mounted yet on cold start (nav-state
    // restore); retry briefly instead of dropping the gate.
    const navigateWhenReady = (name, params, attempt = 0) => {
      if (cancelled) return;
      if (navigationRef.isReady()) {
        if (currentRouteName() !== name) navigationRef.navigate(name, params);
        return;
      }
      if (attempt < 20) setTimeout(() => navigateWhenReady(name, params, attempt + 1), 250);
    };

    const checkGates = async () => {
      if (checkingRef.current) return;
      checkingRef.current = true;
      try {
        const pending = await gateStateService.get(userId);
        if (cancelled) return;

        // MFA verification: re-prompt until the server accepts a code.
        // ensureMfaVerified clears the persisted gate only on success.
        if (pending.mfa && !getMfaState().visible) {
          ensureMfaVerified().catch(() => {
            // Cancelled/failed: the persisted gate stays and the next
            // foreground return re-prompts.
          });
        }

        // MFA enrolment: back to Profile until the server reports TOTP on.
        if (pending.mfa_enrollment) {
          try {
            const res = await authService.getTwoFactorStatus();
            if (res?.data?.totp_enabled === true) {
              await gateStateService.clear(userId, 'mfa_enrollment');
            } else if (!cancelled) {
              const routeNames = navigationRef.isReady()
                ? navigationRef.getRootState()?.routeNames || []
                : [];
              if (routeNames.includes('Profile')) navigateWhenReady('Profile');
              else if (routeNames.includes('MainTabs')) {
                navigateWhenReady('MainTabs', { screen: 'ProfileTab' });
              }
            }
          } catch {
            // Status unknown (offline): keep the gate, retry next return.
          }
        }

        // Compulsory survey (tenant/landlord roots own the Survey route).
        if (['tenant', 'user', 'landlord'].includes(userType)) {
          try {
            const res = await surveyService.myStatus();
            const status = res?.data || null;
            if (cancelled) return;
            if (surveyGateRequired(status)) {
              await gateStateService.set(userId, 'survey', {
                signature: surveyGateSignature(status),
                surveyType: status.survey_type || (userType === 'landlord' ? 'landlord' : 'tenant'),
              });
              navigateWhenReady('Survey', {
                surveyType: status.survey_type || (userType === 'landlord' ? 'landlord' : 'tenant'),
                gate: true,
              });
            } else if (status) {
              // Server says no gate (completed/exempt/not required).
              await gateStateService.clear(userId, 'survey');
            }
          } catch {
            // Status re-check failed (offline etc.): a previously
            // persisted gate must still resume, not vanish.
            if (!cancelled && pending.survey) {
              navigateWhenReady('Survey', {
                surveyType: pending.survey.surveyType || (userType === 'landlord' ? 'landlord' : 'tenant'),
                gate: true,
              });
            }
          }
        }
      } finally {
        checkingRef.current = false;
      }
    };

    checkGates();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') checkGates();
    });
    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [isAuthenticated, userId, userType]);

  return null;
};

export default GateGuard;
