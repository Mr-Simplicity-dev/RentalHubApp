import api from './api';
import { dismissPresentedActivity } from './notificationTrayService';

export const notificationService = {
  getNotifications: async (params = {}) => {
    const response = await api.get('/notifications', { params });
    return response.data;
  },

  getUnreadCount: async () => {
    const response = await api.get('/notifications/unread/count', { suppressRateLimitNotice: true });
    return response.data;
  },

  // One number for everything unread (notifications + messages). The server
  // owns this total so the phone badge, the app logo badge and the web badge
  // all agree.
  getUnreadActivity: async () => {
    const response = await api.get('/notifications/unread/activity', { suppressRateLimitNotice: true });
    return response.data;
  },

  markAsRead: async (notificationId) => {
    const response = await api.patch(`/notifications/${notificationId}/read`);
    void dismissPresentedActivity({ notificationId });
    return response.data;
  },

  markAllAsRead: async () => {
    const before = Date.now();
    const response = await api.patch('/notifications/read-all');
    void dismissPresentedActivity({ allNotifications: true, before });
    return response.data;
  },

  deleteNotification: async (notificationId) => {
    const response = await api.delete(`/notifications/${notificationId}`);
    void dismissPresentedActivity({ notificationId });
    return response.data;
  },
};
