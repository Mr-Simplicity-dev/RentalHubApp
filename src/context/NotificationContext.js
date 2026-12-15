import {notificationService} from '../services/notificationService';
import * as Notifications from 'expo-notifications';
import React, { createContext, useContext, useEffect } from 'react';
import { AppState, NativeModules } from 'react-native';
import {
  isPropertyRequestQueueNotification,
  navigationRef,
  openNotificationDestination,
  openNotificationLink,
} from '../navigation/navigationRef';
import {
  configureNotificationPresentation,
  registerForPushNotifications,
} from '../services/pushNotificationService';
import {
  resetBadgeSession,
  subscribeBadgeSettings,
  syncAppIconBadge,
} from '../services/appBadgeService';
import { AuthContext } from './AuthContext';
import { RealtimeContext } from './RealtimeContext';

export const NotificationContext = createContext(null);

configureNotificationPresentation();

export const openResponse = (response, { isActive = () => true, timers } = {}) => {
  const data = response?.notification?.request?.content?.data || {};
  let attempts = 0;
  const open = () => {
    if (!isActive()) return;
    if (!navigationRef.isReady()) {
      if (attempts++ >= 40) return;
      const timer = setTimeout(() => { timers?.delete(timer); open(); }, 250);
      timers?.add(timer);
      return;
    }
    if(/^\d+$/.test(String(data.notificationId||'')))void notificationService.markAsRead(data.notificationId).then(()=>syncAppIconBadge('push_read')).catch(()=>{});
    if (/^property_/.test(String(data.type || data.notification_type || ''))) {
      openNotificationDestination({ screen: 'Notifications' });
      return;
    }
    if (openNotificationDestination(data)) return;
    if (isPropertyRequestQueueNotification(data)) {
      openNotificationDestination({ screen: 'Notifications' });
      return;
    }
    if (data.link) {
      void openNotificationLink(data.link).then((opened) => {
        if (!opened && isActive()) openNotificationDestination({ screen: 'Notifications' });
      }).catch((error) => {
        console.warn('Opening notification destination failed:', error.message);
        if (isActive()) openNotificationDestination({ screen: 'Notifications' });
      });
      return;
    }
    openNotificationDestination({ screen: 'Notifications' });
  };
  open();
};

export const NotificationProvider = ({ children }) => {
  const { isAuthenticated, user, loading: authLoading } = useContext(AuthContext);
  const realtime = useContext(RealtimeContext);
  const subscribe = realtime?.subscribe;
  const connected = realtime?.connected;

  useEffect(() => {
    if (authLoading || !isAuthenticated || !user?.id) return undefined;
    let timer;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => { void syncAppIconBadge('realtime_unread_change').catch(() => {}); }, 150);
    };
    void syncAppIconBadge('realtime_connected').catch(() => {});
    const subscriptions = ['unread:changed', 'message:new', 'message:read', 'message:deleted', 'notification:new']
      .map(event => subscribe?.(event, refresh));
    return () => { clearTimeout(timer); subscriptions.forEach(unsubscribe => unsubscribe?.()); };
  }, [authLoading, isAuthenticated, user?.id, subscribe, connected]);

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      void resetBadgeSession().catch(() => {});
    }
  }, [isAuthenticated, authLoading]);

  useEffect(() => {
    if (authLoading || !isAuthenticated || !user?.id) return undefined;
    let active = true;
    const timers = new Set();
    const opened = new Set();
    const handleResponse = response => {
      const request = response?.notification?.request;
      const recipient = request?.content?.data?.receiverId;
      if (!active || (recipient != null && String(recipient) !== String(user.id))) return;
      const key = request?.content?.data?.badgeSummary ? null : request?.identifier;
      if (key && opened.has(key)) return;
      if (key) opened.add(key);
      openResponse(response, { isActive: () => active, timers });
    };
    const checkNativeSummaryTap = async () => {
      if (!active || !NativeModules?.RentalHubIncomingCalls?.consumeUnreadSummaryTap) return;
      try {
        if (await NativeModules.RentalHubIncomingCalls.consumeUnreadSummaryTap() && active) {
          openResponse({ notification: { request: { content: { data: { screen: 'Notifications', badgeSummary: true } } } } }, { isActive: () => active, timers });
        }
      } catch (_error) {}
    };
    void checkNativeSummaryTap();
    const summaryTapTimer = NativeModules?.RentalHubIncomingCalls?.consumeUnreadSummaryTap
      ? setInterval(() => { if (active && AppState.currentState === 'active') void checkNativeSummaryTap(); }, 750) : null;
    let registering = false, refreshPending = false, attempts = 0, lastRegistered = 0, retryTimer, retryAfter = 0;
    const register = async (requestPermission = false) => {
      if (!active || registering || Date.now() < retryAfter || (!requestPermission && Date.now() - lastRegistered < 60000)) return;
      registering = true;
      try {
        const result = await registerForPushNotifications({ requestPermission });
        if (active && result?.success) { attempts = 0; lastRegistered = Date.now(); clearTimeout(retryTimer); }
      } catch (error) {
        console.warn('Push notification registration failed:', error.message);
        if (error.response?.status === 429) {
          const seconds = Number(error.response.headers?.['retry-after']);
          const delay = Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 60000;
          retryAfter = Date.now() + delay;
          clearTimeout(retryTimer);
          if (active) retryTimer = setTimeout(() => { void register(false); }, delay + 100);
        } else if (active && attempts < 3) retryTimer = setTimeout(() => { void register(false); }, [3000, 10000, 30000][attempts++]);
      } finally {
        registering = false;
        if (active) void syncAppIconBadge('notification_permission_ready').catch(() => {});
        if (active && refreshPending) { refreshPending = false; lastRegistered = 0; void register(false); }
      }
    };
    void resetBadgeSession().then(() => register(true)).catch(() => {});
    const tokenSubscription = Notifications.addPushTokenListener?.(() => {
      if (registering) refreshPending = true;
      else { lastRegistered = 0; void register(false); }
    });


    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener(handleResponse);
    const receivedSubscription =
      Notifications.addNotificationReceivedListener(notification => {
        if (notification.request.content.data?.badgeSummary) return;
        const timer = setTimeout(() => {
          timers.delete(timer);
          if (active) void syncAppIconBadge('push_received').catch(() => {});
        }, 900);
        timers.add(timer);
      });
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && active) {
        void checkNativeSummaryTap();
        void register(false);
        void syncAppIconBadge('app_foregrounded').catch(() => {});
      }
    });
    const badgeSettingsSubscription = subscribeBadgeSettings();

    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (active && response) {
        handleResponse(response);
        void syncAppIconBadge('notification_opened').catch(() => {});
        void Notifications.clearLastNotificationResponseAsync?.();
      }
    });

    return () => {
      active = false;

      clearInterval(summaryTapTimer);
      clearTimeout(retryTimer);
      tokenSubscription?.remove();
      timers.forEach(clearTimeout);
      void resetBadgeSession().catch(() => {});
      responseSubscription.remove();
      receivedSubscription.remove();
      appStateSubscription.remove();
      badgeSettingsSubscription();
    };
  }, [isAuthenticated, user?.id, authLoading]);

  useEffect(() => {
    if (authLoading || !isAuthenticated || !user?.id) return undefined;
    let active = true;
    let timer;
    const schedule = () => {
      const base = connected ? 120000 : 30000;
      const delay = base + Math.floor(Math.random() * 5000);
      timer = setTimeout(async () => {
        if (!active) return;
        if (AppState.currentState === 'active') {
          await syncAppIconBadge('foreground_poll').catch(() => {});
        }
        if (active) schedule();
      }, delay);
    };
    schedule();
    return () => { active = false; clearTimeout(timer); };
  }, [authLoading, isAuthenticated, user?.id, connected]);

  return (
    <NotificationContext.Provider value={{}}>
      {children}
    </NotificationContext.Provider>
  );
};
