import React, { useContext, useEffect, useState } from 'react';
import { useFonts } from 'expo-font';
import { StatusBar, NativeModules, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from './context/AuthContext';
import { RealtimeProvider, RealtimeContext } from './context/RealtimeContext';
import { NotificationProvider } from './context/NotificationContext';
import { TourProvider } from './context/TourContext';
import { LanguageProvider } from './context/LanguageContext';
import { TypographyProvider } from './context/TypographyContext';
import AppNavigator from './navigation/AppNavigator';
import Toast from 'react-native-toast-message';
import BrandSplash from './components/brand/BrandSplash';
import NativeTourManager from './components/tour/NativeTourManager';
import TourNavigationBridge from './components/tour/TourNavigationBridge';
import NetworkStatusBanner from './components/common/NetworkStatusBanner';
import NativeCallOverlay from './components/calls/NativeCallOverlay';
import AppUpdateIndicator from './components/common/AppUpdateIndicator';
import NinCaptureModal from './components/identity/NinCaptureModal';
import MfaCodeModal from './components/common/MfaCodeModal';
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
  const [showSplash, setShowSplash] = useState(true);
  const nativeCalls = NativeModules?.RentalHubIncomingCalls;
  const { activeCall } = useContext(RealtimeContext || AuthContext) || {};
  const [lockedCallId, setLockedCallId] = useState(null);
  const [laidOutLockedId, setLaidOutLockedId] = useState(null);
  const [answeredLockedId, setAnsweredLockedId] = useState(null);
  const [lockModeReady, setLockModeReady] = useState(!nativeCalls?.getLockedAnswer);
  useEffect(() => {
    if (!nativeCalls?.getLockedAnswer) return undefined;
    let mounted = true;
    const check = async () => {
      try {
        const id = await nativeCalls.getLockedAnswer();
        if (mounted) { setLockedCallId(id || null); setLockModeReady(true); }
      } catch { /* Keep the dashboard hidden until the native guard responds. */ }
    };
    void check();
    const timer = setInterval(check, 350);
    return () => { mounted = false; clearInterval(timer); };
  }, [nativeCalls]);

  useEffect(() => {
    if (!lockedCallId || laidOutLockedId !== lockedCallId || !nativeCalls?.showLockedCall) return undefined;
    // The call-only tree has committed before allowing the Activity above keyguard.
    let cancelled = false;
    const show = () => { if (!cancelled) void nativeCalls.showLockedCall(lockedCallId).catch(() => {}); };
    show();
    const timer = setInterval(show, 1000);
    return () => { cancelled = true; clearInterval(timer); };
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

  // Audit item 2: a cached authenticated start must not sit through the
  // 3.2s brand intro — AuthContext restores the session immediately, so
  // drop the splash as soon as that restore lands. The timed intro remains
  // only for signed-out starts.
  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      setShowSplash(false);
      return undefined;
    }
    if (!fontsReady) return undefined;
    const timer = setTimeout(() => setShowSplash(false), APP_INTRO_DURATION_MS);
    return () => clearTimeout(timer);
  }, [fontsReady, authLoading, isAuthenticated]);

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

  const ready = lockModeReady && !showSplash && !authLoading && fontsReady;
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
      {isAuthenticated ? <MfaCodeModal /> : null}
      <TourNavigationBridge />
      <NativeTourManager />
      <Toast />
        </>
      )}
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
      <SafeAreaProvider>
        <TypographyProvider>
          <AuthProvider>
            <LanguageProvider fallback={<BrandSplash fontsReady={false} />}>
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
    </AppErrorBoundary>
  );
};

export default App;
