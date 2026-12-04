import * as Notifications from 'expo-notifications';

export async function dismissPresentedActivity(match = {}) {
  try {
    const presented = await Notifications.getPresentedNotificationsAsync();
    const selected = presented.filter(item => {
      const data = item.request?.content?.data || {};
      if (data.badgeSummary || ['incoming_call', 'call_cancelled'].includes(data.type)) return false;
      if (match.before && Number.isFinite(Number(item.date)) && Number(item.date) > match.before) return false;
      if (match.allNotifications) return /^\d+$/.test(String(data.notificationId || ''));
      if (match.notificationId != null) return String(data.notificationId || '') === String(match.notificationId);
      if (match.messageId != null) return String(data.messageId || '') === String(match.messageId);
      if (match.senderId != null) return data.screen === 'Messages' && String(data.senderId || '') === String(match.senderId);
      return Boolean(match.type && data.type === match.type);
    });
    await Promise.allSettled(selected.map(item => Notifications.dismissNotificationAsync(item.request.identifier)));
  } catch (_error) {}
}
