import { translateUi as ui } from '../i18n/interfaceRuntime.cjs';
import { NativeModules, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { messageService } from './messageService';
import { notificationService } from './notificationService';
import {
  getAppSettings,
  subscribeAppSettings,
} from './appSettingsService';
import { trackMobileEvent } from './mobileDiagnosticsService';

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
  // Prefer the server's single combined total so the count cannot drift
  // between the icon badge and the in-app badge.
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
const SUMMARY_CHANNEL_ID = 'unread-activity';
const SUMMARY_TEMPLATE = '{missed} missed calls · {messages} unread messages · {updates} other updates';
let sessionVersion = 0;
let refreshVersion = 0;
let badgeQueue = Promise.resolve();
let lastTrackedCountsSignature = null;
let lastSummaryFailureAt = 0;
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
const SUMMARY_FAILURE_TELEMETRY_COOLDOWN_MS = 15 * 60 * 1000;

const ensureSummaryChannel = async () => {
  await Notifications.setNotificationChannelAsync(SUMMARY_CHANNEL_ID, {
    name: ui('Unread activity'),
    importance: Notifications.AndroidImportance.LOW,
    showBadge: true,
    sound: null,
    enableVibrate: false,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility?.PRIVATE ?? 0,
  });
};

export const resetBadgeSession = () => {
  sessionVersion += 1;
  lastTrackedCountsSignature = null;
  lastSummaryFailureAt = 0;
  publishUnreadActivity(emptyUnreadActivity);
  return clearAppIconBadge();
};
export const setAppIconBadgeCount = (count, activity = null) => {
  const version = sessionVersion;
  const total = Number.isFinite(Number(count)) ? Math.max(0, Math.floor(Number(count))) : 0;
  badgeQueue = badgeQueue.catch(() => {}).then(async () => {
    if (version !== sessionVersion) return;
    const settings = await getAppSettings();
    if (version !== sessionVersion) return;
    const value = settings.notificationBadges === false ? 0 : total;
    const missed = activity?.unreadMissedCalls;
    const messages = activity?.unreadMessages;
    const updates = activity?.unreadOtherUpdates;
    const hasBreakdown = [missed, messages, updates].every(n => Number.isFinite(n) && n >= 0) && missed + messages + updates === total;
    const summary = hasBreakdown
      ? ui(SUMMARY_TEMPLATE, { missed, messages, updates })
      : ui('{count} unread updates', { count: value });

    // Android launchers only show an app badge while the app owns an active
    // notification (or exposes a launcher-specific badge provider). A silent,
    // low-priority summary keeps the unread number visible after the app is
    // minimised; setBadgeCountAsync handles launchers that support ShortcutBadger.
    if (Platform.OS === 'android') {
      const native = NativeModules?.RentalHubIncomingCalls;
      if (native?.configureUnreadSummary && native?.updateUnreadSummary) {
        try {
          native.configureUnreadSummary(settings.notificationBadges !== false, ui(SUMMARY_TEMPLATE));
          await Promise.allSettled([Notifications.dismissNotificationAsync?.(SUMMARY_ID), Notifications.cancelScheduledNotificationAsync?.(SUMMARY_ID)]);
          if (version !== sessionVersion) return;
          await native.updateUnreadSummary(value, hasBreakdown ? missed : -1, hasBreakdown ? messages : -1,
            hasBreakdown ? updates : -1, Number(activity?.asOf || 0), summary);
        } catch (error) {
          if (Date.now() - lastSummaryFailureAt >= SUMMARY_FAILURE_TELEMETRY_COOLDOWN_MS) {
            lastSummaryFailureAt = Date.now();
            trackMobileEvent('app_icon_badge_summary_failed', { message: String(error?.message || error) });
          }
        }
      } else
      if (value === 0) {
        await Promise.allSettled([
          Notifications.dismissNotificationAsync?.(SUMMARY_ID),
          Notifications.cancelScheduledNotificationAsync?.(SUMMARY_ID),
        ]);
      } else {
        let canPostSummary = false;
        try {
          const permission = await Notifications.getPermissionsAsync();
          canPostSummary = permission.granted || permission.status === 'granted';
        } catch {
          canPostSummary = false;
        }

        if (version !== sessionVersion) return;
        if (canPostSummary) {
          try {
            await ensureSummaryChannel();
            if (version !== sessionVersion) return;
            await Notifications.scheduleNotificationAsync({
              identifier: SUMMARY_ID,
              content: {
                title: ui('Amana RentalHub NG'),
                body: summary,
                badge: value,
                sound: false,
                autoDismiss: false,
                data: { screen: 'Notifications', badgeSummary: true },
              },
              trigger: { channelId: SUMMARY_CHANNEL_ID },
            });
          } catch (error) {
            const now = Date.now();
            if (now - lastSummaryFailureAt >= SUMMARY_FAILURE_TELEMETRY_COOLDOWN_MS) {
              lastSummaryFailureAt = now;
              trackMobileEvent('app_icon_badge_summary_failed', {
                message: String(error?.message || error),
              });
            }
          }
        }
      }
    }

    if (version !== sessionVersion) return;
    try {
      const supported = await Notifications.setBadgeCountAsync(value);
      return { supported, total: value };
    } catch {
      // Badge support varies by Android launcher; failure should never affect the app.
      return { supported: false, total: value };
    }
  });
  return badgeQueue;
};
export const clearAppIconBadge = () => setAppIconBadgeCount(0);

export const syncAppIconBadge = async (reason = 'manual') => {
  const version = sessionVersion;
  const refresh = ++refreshVersion;
  const settings = await getAppSettings();
  if (version !== sessionVersion || refresh !== refreshVersion) return { stale: true };
  const counts = await fetchUnreadActivityCount();
  if (version !== sessionVersion || refresh !== refreshVersion) return { stale: true };
  // Disabling the launcher badge must not disable unread counts inside RentalHub.
  publishUnreadActivity(counts);
  if (settings.notificationBadges === false) {
    await clearAppIconBadge();
    return { ...counts, disabled: true };
  }
  await setAppIconBadgeCount(counts.total, counts);
  const signature = [counts.total, counts.unreadMessages, counts.unreadNotifications].join(':');
  if (signature !== lastTrackedCountsSignature) {
    lastTrackedCountsSignature = signature;
    trackMobileEvent('app_icon_badge_synced', {
      reason,
      total: counts.total,
      unread_messages: counts.unreadMessages,
      unread_notifications: counts.unreadNotifications,
    });
  }
  return counts;
};

export const subscribeBadgeSettings = () =>
  subscribeAppSettings((settings) => {
    if (settings.notificationBadges === false) {
      clearAppIconBadge().catch(() => {});
    } else {
      syncAppIconBadge('settings_enabled').catch(() => {});
    }
  });
