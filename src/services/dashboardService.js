import api from './api';

// Audit item 1: api.js may replay a per-user+role offline snapshot for these
// dashboard GETs. Preserve that marker on the returned payload so callers
// can label the data as last-updated instead of treating it as live.
const withOfflineMarker = (response) => {
  const data = response?.data;
  if (response?.__offlineSnapshot && data && typeof data === 'object') {
    return {
      ...data,
      __offlineSnapshot: true,
      __offlineSnapshotSavedAt: response.__offlineSnapshotSavedAt || null,
    };
  }
  return data;
};

export const dashboardService = {
  getTenantStats: async () => {
    const response = await api.get('/dashboard/tenant/stats');
    return withOfflineMarker(response);
  },

  getLandlordStats: async () => {
    const response = await api.get('/dashboard/landlord/stats');
    return withOfflineMarker(response);
  },

  getTenantRecentActivities: async (limit = 10) => {
    const response = await api.get('/dashboard/tenant/recent-activities', {
      params: { limit },
    });
    return withOfflineMarker(response);
  },

  getTenantPaidPropertyLocations: async (limit = 6) => {
    const response = await api.get('/dashboard/tenant/paid-property-locations', {
      params: { limit },
    });
    return withOfflineMarker(response);
  },

  getLandlordRecentActivities: async (limit = 10) => {
    const response = await api.get('/dashboard/landlord/recent-activities', {
      params: { limit },
    });
    return withOfflineMarker(response);
  },

  // New endpoint from backend
  getAdminStats: async () => {
    const response = await api.get('/dashboard/admin/stats');
    return withOfflineMarker(response);
  },
};
