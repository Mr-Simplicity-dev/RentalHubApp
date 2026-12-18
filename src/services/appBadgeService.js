import { NativeModules, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { messageService } from './messageService';
import { notificationService } from './notificationService';
import {
  getAppSettings,
  subscribeAppSettings,
} from './appSettingsService';
import { trackMobileEvent } from './mobileDiagnosticsService';

// Badge semantics (audit 2026-12-18, items 14-16):
//   bell badge     = unread notifications only
//   envelope badge = unread messages only
//   app-icon badge = none. A combined notifications+messages total on the
//   launcher icon (and the Android unread-summary notification that kept it
//   alive) mislabels which surface needs attention, so it is removed here.
//   This service still publishes the separate counts for the in-app bell
//   and envelope badges, and actively clears any icon badge / summary left
//   behind by an older build.

const toCount = (response) => {
  const candidates = [
    response?.data?.unread_count,
    response?.data?.count,
    response?.unread_count,
    response?.count,
  ];
  const value = candidates.find((candidate) => candidate !== undefined && candidate !== null);
  const count = Number(value || 0);
  return Number.isFinite(count) ? Math.max(0, count) : 0;
};

export const fetchUnreadActivityCount = async () => {
  const activityResult = await Promise.allSettled([
    notificationService.getUnreadActivity(),
  ]);
  if (activityResult[0].status === 'rejected' && activityResult[0].reason?.response?.status === 429) {
    throw activityResult[0].reason;
  }

  if (activityResult[0].status === 'fulfilled') {
    const data = activityResult[0].value?.data || {};
    const total = Number(data.total ?? data.unread_count ?? NaN);
    const unreadNotifications = Number(data.unread_notifications || 0);
    const unreadMessages = Number(data.unread_messages || 0);
    if (Number.isFinite(total)) {
      return {
        total: Math.max(0, total),
        unreadMessages: Math.max(0, unreadMessages),
        unreadNotifications: Math.max(0, unreadNotifications),
        unreadMissedCalls: data.unread_missed_calls == null ? null : Math.max(0, Number(data.unread_missed_calls) || 0),
        unreadOtherUpdates: data.unread_other_updates == null ? null : Math.max(0, Number(data.unread_other_updates) || 0),
        asOf: Number(data.as_of || 0),
      };
    }
  }

  const [messageResult, notificationResult] = await Promise.allSettled([
    messageService.getUnreadCount(),
    notificationService.getUnreadCount(),
  ]);

  if (messageResult.status === 'rejected' || notificationResult.status === 'rejected') throw new Error('Unread counts unavailable');
  const unreadMessages =
    messageResult.status === 'fulfilled' ? toCount(messageResult.value) : 0;
  const unreadNotifications =
    notificationResult.status === 'fulfilled' ? toCount(notificationResult.value) : 0;

  return {
    total: unreadMessages + unreadNotifications,
    unreadMessages,
    unreadNotifications,
    unreadMissedCalls: null,
    unreadOtherUpdates: null,
  };
};

const SUMMARY_ID = 'rentalhub-unread-summary';
let sessionVersion = 0;
let refreshVersion = 0;
let badgeQueue = Promise.resolve();
let lastTrackedCountsSignature = null;
const emptyUnreadActivity = Object.freeze({ total: 0, unreadMessages: 0, unreadNotifications: 0, unreadMissedCalls: 0, unreadOtherUpdates: 0 });
let unreadActivity = emptyUnreadActivity;
const unreadListeners = new Set();
export const getUnreadActivitySnapshot = () => unreadActivity;
export const subscribeUnreadActivity = listener => {
  unreadListeners.add(listener);
  return () => unreadListeners.delete(listener);
};
const publishUnreadActivity = counts => {
  unreadActivity = counts;
  unreadListeners.forEach(listener => listener());
};

// Clear (never set) the launcher icon badge and the legacy Android unread
// summary. Queued and version-guarded so a stale clear from a previous
// session cannot run after logout/login.
const clearAppIconBadgeInternal = () => {
  const version = sessionVersion;
  badgeQueue = badgeQueue.catch(() => {}).then(async () => {
    if (version !== sessionVersion) return { supported: false, total: 0, stale: true };

    if (Platform.OS === 'android') {
      const native = NativeModules?.RentalHubIncomingCalls;
      if (native?.configureUnreadSummary && native?.updateUnreadSummary) {
        try {
          native.configureUnreadSummary(false, '');
          await native.updateUnreadSummary(0, -1, -1, -1, 0, '');
        } catch {
          // Native summary already gone / unavailable; the Expo dismissal
          // and badge clear below still run.
        }
      }
      await Promise.allSettled([
        Notifications.dismissNotificationAsync?.(SUMMARY_ID),
        Notifications.cancelScheduledNotificationAsync?.(SUMMARY_ID),
      ]);
    }

    if (version !== sessionVersion) return { supported: false, total: 0, stale: true };
    try {
      const supported = await Notifications.setBadgeCountAsync(0);
      return { supported, total: 0 };
    } catch {
      // Badge support varies by Android launcher; failure should never affect the app.
      return { supported: false, total: 0 };
    }
  });
  return badgeQueue;
};

export const resetBadgeSession = () => {
  sessionVersion += 1;
  lastTrackedCountsSignature = null;
  publishUnreadActivity(emptyUnreadActivity);
  return clearAppIconBadgeInternal();
};

// Legacy API kept for existing callers: the count is intentionally ignored.
// There is no app-icon badge any more; calling this only clears leftovers.
export const setAppIconBadgeCount = () => clearAppIconBadgeInternal();
export const clearAppIconBadge = () => clearAppIconBadgeInternal();

export const syncAppIconBadge = async (reason = 'manual') => {
  const version = sessionVersion;
  const refresh = ++refreshVersion;
  const settings = await getAppSettings();
  if (version !== sessionVersion || refresh !== refreshVersion) return { stale: true };
  const counts = await fetchUnreadActivityCount();
  if (version !== sessionVersion || refresh !== refreshVersion) return { stale: true };
  // Publish the separate bell/envelope counts, then make sure no combined
  // total is sitting on the app icon.
  publishUnreadActivity(counts);
  await clearAppIconBadgeInternal();
  const signature = [counts.total, counts.unreadMessages, counts.unreadNotifications].join(':');
  if (signature !== lastTrackedCountsSignature) {
    lastTrackedCountsSignature = signature;
    trackMobileEvent('unread_activity_synced', {
      reason,
      total: counts.total,
      unread_messages: counts.unreadMessages,
      unread_notifications: counts.unreadNotifications,
    });
  }
  return settings.notificationBadges === false ? { ...counts, disabled: true } : counts;
};

export const subscribeBadgeSettings = () =>
  subscribeAppSettings((settings) => {
    if (settings.notificationBadges === false) {
      clearAppIconBadge().catch(() => {});
    } else {
      syncAppIconBadge('settings_enabled').catch(() => {});
    }
  });
