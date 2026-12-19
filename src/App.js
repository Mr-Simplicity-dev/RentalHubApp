import React, { useContext, useEffect, useState } from 'react';
import { useFonts } from 'expo-font';
import { AppState, StatusBar, NativeModules, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './context/AuthContext';
import { RealtimeProvider, RealtimeContext } from './context/RealtimeContext';
import { NotificationProvider } from './context/NotificationContext';
import { TourProvider } from './context/TourContext';
import { LanguageContext, LanguageProvider } from './context/LanguageContext';
import { TypographyProvider } from './context/TypographyContext';
import AppNavigator from './navigation/AppNavigator';
import Toast from 'react-native-toast-message';
import InformationMessages, { installInformationMessages } from './components/common/InformationMessages';

// Route every existing Toast.show call through the approved Amana
// RentalHub information-message presentation (important modal /
// success card / persistent closable card). No second toast system.
installInformationMessages(Toast);
import BrandSplash from './components/brand/BrandSplash';
import NativeTourManager from './components/tour/NativeTourManager';
import TourNavigationBridge from './components/tour/TourNavigationBridge';
import NetworkStatusBanner from './components/common/NetworkStatusBanner';
import NativeCallOverlay from './components/calls/NativeCallOverlay';
import AppUpdateIndicator from './components/common/AppUpdateIndicator';
import NinCaptureModal from './components/identity/NinCaptureModal';
import MfaCodeModal from './components/common/MfaCodeModal';
import GateGuard from './components/common/GateGuard';
import AppErrorBoundary from './components/common/AppErrorBoundary';
import AppText from './components/common/AppText';
import { subscribeNetworkStatus } from './services/networkStatusService';
import { flushOfflineQueue, hydrateOfflineQueue } from './services/offlineActionQueueService';
import { trackMobileEvent } from './services/mobileDiagnosticsService';
import { checkForAppUpdate } from './services/appUpdateService';
import { AuthContext } from './context/AuthContext';

const APP_INTRO_DURATION_MS = 3200;

export const AppContent = ({ fontsReady = true } = {}) => {
  const {
    isAuthenticated,
    isImpersonating,
    loading: authLoading,
    user,
  } = useContext(AuthContext);
  const { ready: languageReady } = useContext(LanguageContext) || {};
  const [showSplash, setShowSplash] = useState(true);
  const nativeCalls = NativeModules?.RentalHubIncomingCalls;
  const { activeCall } = useContext(RealtimeContext || AuthContext) || {};
  const [lockedCallId, setLockedCallId] = useState(null);
  const [laidOutLockedId, setLaidOutLockedId] = useState(null);
  const [answeredLockedId, setAnsweredLockedId] = useState(null);
  const [lockModeReady, setLockModeReady] = useState(!nativeCalls?.getLockedAnswer);
  // Hang guard: a native bridge call that never settles must not hold the
  // whole app on the splash forever. Each check is time-boxed, checks never
  // overlap (the old 350ms interval piled up runOnUiThread work when the
  // native side was slow), and if the guard has not answered within 6s the
  // app opens anyway — polling continues, so a late locked-call answer
  // still replaces the dashboard with the call-only view below.
  useEffect(() => {
    if (!nativeCalls?.getLockedAnswer) return undefined;
    let mounted = true;
    let inFlight = false;
    const check = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const id = await Promise.race([
          nativeCalls.getLockedAnswer(),
          new Promise((resolve) => setTimeout(() => resolve(undefined), 1500)),
        ]);
        if (mounted && id !== undefined) {
          setLockedCallId((current) => (current === (id || null) ? current : id || null));
          setLockModeReady(true);
        }
      } catch { /* Keep polling; the fail-open timer below bounds the wait. */ }
      finally { inFlight = false; }
    };
    void check();
    const timer = setInterval(check, 350);
    const failOpen = setTimeout(() => { if (mounted) setLockModeReady(true); }, 6000);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    return () => { mounted = false; clearInterval(timer); clearTimeout(failOpen); appState.remove(); };
  }, [nativeCalls]);

  useEffect(() => {
    if (!lockedCallId || laidOutLockedId !== lockedCallId || !nativeCalls?.showLockedCall) return undefined;
    // The call-only tree has committed before allowing the Activity above keyguard.
    let cancelled = false;
    let inFlight = false;
    let timer = null;
    const show = async () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      try {
        const shown = await nativeCalls.showLockedCall(lockedCallId);
        // Stop once the native side confirms: the old code re-issued this
        // bridge call every second for the whole locked call.
        if (shown && timer) { clearInterval(timer); timer = null; }
      } catch { /* Retry on the next tick. */ }
      finally { inFlight = false; }
    };
    void show();
    timer = setInterval(show, 1000);
    return () => { cancelled = true; if (timer) clearInterval(timer); };
  }, [lockedCallId, laidOutLockedId, nativeCalls]);

  useEffect(() => {
    if (!lockedCallId || !nativeCalls?.finishLockedCall) return undefined;
    const matching = activeCall?.callId === lockedCallId;
    if (matching && activeCall.status === 'accepted') {
      setAnsweredLockedId(lockedCallId);
      return undefined;
    }
    const delay = answeredLockedId === lockedCallId || (matching && activeCall.status !== 'ringing') || (!authLoading && !isAuthenticated) ? 0 : 55000;
    const timer = setTimeout(() => { void nativeCalls.finishLockedCall(lockedCallId).catch(() => {}); }, delay);
    return () => clearTimeout(timer);
  }, [lockedCallId, answeredLockedId, activeCall?.callId, activeCall?.status, authLoading, isAuthenticated, nativeCalls]);

  // Exactly one JS splash: this BrandSplash mount covers font, language
  // and auth restoration (see `ready` below); no provider or navigator
  // fallback may mount a second one. Audit item 2: a cached authenticated
  // start must not sit through the 3.2s brand intro — AuthContext restores
  // the session immediately, so drop the splash as soon as that restore
  // lands. The timed intro remains only for signed-out starts, and its
  // timer is keyed to fontsReady alone so an auth-state change landing
  // mid-intro cannot restart/extend the same splash.
  useEffect(() => {
    if (!authLoading && isAuthenticated) setShowSplash(false);
  }, [authLoading, isAuthenticated]);

  useEffect(() => {
    // Never gate splash timer on fonts/auth: stall would strand touches.
    const timer = setTimeout(() => setShowSplash(false), APP_INTRO_DURATION_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    trackMobileEvent('app_opened', { source: 'native_app_root' });
    checkForAppUpdate().catch(() => {});
  }, []);

  useEffect(() => {
    hydrateOfflineQueue().catch(() => {});
  }, [
    authLoading,
    isAuthenticated,
    isImpersonating,
    user?.id,
    user?.user_type,
  ]);

  useEffect(() => {
    if (authLoading || !isAuthenticated) {
      return undefined;
    }

    flushOfflineQueue().catch(() => {});
    const unsubscribe = subscribeNetworkStatus((status) => {
      if (status.online && !status.weak) {
        flushOfflineQueue().catch(() => {});
      }
    });
    return unsubscribe;
  }, [
    authLoading,
    isAuthenticated,
    isImpersonating,
    user?.id,
    user?.user_type,
  ]);

  const [bootTimedOut, setBootTimedOut] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setBootTimedOut(true), 10000);
    return () => clearTimeout(timer);
  }, []);
  const ready = bootTimedOut || (lockModeReady && !showSplash && !authLoading && fontsReady && Boolean(languageReady));
  const matchingLockedCall = Boolean(lockedCallId && activeCall?.callId === lockedCallId && isAuthenticated);
  return (
    <>
      {lockedCallId ? (
        <View key={lockedCallId} onLayout={() => setLaidOutLockedId(lockedCallId)}
          style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: '#071a3d', justifyContent: 'center' }}>
          {!matchingLockedCall && <AppText style={{ color: '#fff', textAlign: 'center' }}>Connecting Amana RentalHub call…</AppText>}
        </View>
      ) : !ready ? (
        <BrandSplash duration={APP_INTRO_DURATION_MS} fontsReady={fontsReady} showProgressPercent={false} />
      ) : (
        <>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      <NetworkStatusBanner />
      <AppNavigator />
      {isAuthenticated ? <AppUpdateIndicator /> : null}
      {isAuthenticated ? <NinCaptureModal /> : null}
      {isAuthenticated ? <GateGuard /> : null}
      <TourNavigationBridge />
      <NativeTourManager />
        </>
      )}
      {/* MFA prompt and Toast live outside the ready branch: an MFA
          challenge raised while the splash/locked view was up previously
          had no modal mounted, so its promise (and the request awaiting
          it) hung with no way to answer. */}
      {isAuthenticated && !lockedCallId ? <MfaCodeModal /> : null}
      <InformationMessages suppressed={Boolean(lockedCallId)} callActive={Boolean(activeCall && activeCall.status !== 'ended')} />
      {isAuthenticated && (lockedCallId ? matchingLockedCall : lockModeReady && (ready || activeCall?.status === 'accepted')) ? <NativeCallOverlay key="active-call-overlay" lockedOnly={Boolean(lockedCallId)} /> : null}
    </>
  );
};

const App = () => {
  const [fontsLoaded, fontError] = useFonts({
    'Inter-Regular': require('../assets/fonts/Inter-Regular.ttf'),
    'Inter-Medium': require('../assets/fonts/Inter-Medium.ttf'),
    'Inter-SemiBold': require('../assets/fonts/Inter-SemiBold.ttf'),
    'Inter-Bold': require('../assets/fonts/Inter-Bold.ttf'),
  });

  return (
    <AppErrorBoundary>
      <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <TypographyProvider>
          <AuthProvider>
            <LanguageProvider>
              <RealtimeProvider>
                <NotificationProvider>
                  <TourProvider>
                    <AppContent fontsReady={fontsLoaded || Boolean(fontError)} />
                  </TourProvider>
                </NotificationProvider>
              </RealtimeProvider>
            </LanguageProvider>
          </AuthProvider>
        </TypographyProvider>
      </SafeAreaProvider>
      </GestureHandlerRootView>
    </AppErrorBoundary>
  );
};

export default App;
