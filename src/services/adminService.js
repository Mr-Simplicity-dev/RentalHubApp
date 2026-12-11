import api from './api';

export const adminService = {
  getStats: async () => {
    const response = await api.get('/admin/stats');
    return response.data;
  },

  getUsers: async (params = {}) => {
    const response = await api.get('/admin/users', { params });
    return response.data;
  },

  getUserById: async (id) => {
    const response = await api.get(`/admin/users/${id}`);
    return response.data;
  },

  verifyUser: async (id, reason) => {
    const response = await api.patch(`/admin/users/${id}/verify`, { reason });
    return response.data;
  },

  deleteUser: async (id, reason) => {
    const response = await api.delete(`/admin/users/${id}`, {
      data: { reason },
    });
    return response.data;
  },

  getPendingVerifications: async (params = {}) => {
    const response = await api.get('/admin/verifications/pending', { params });
    return response.data;
  },

  approveVerification: async (id, note) => {
    const response = await api.post(`/admin/verifications/${id}/approve`, {note});
    return response.data;
  },

  rejectVerification: async (id) => {
    const response = await api.post(`/admin/verifications/${id}/reject`);
    return response.data;
  },

  getProperties: async (params = {}) => {
    const response = await api.get('/admin/properties', { params });
    return response.data;
  },

  getPendingProperties: async () => {
    const response = await api.get('/admin/properties/pending');
    return response.data;
  },

  getPropertyById: async (id) => {
    const response = await api.get(`/admin/properties/${id}`);
    return response.data;
  },

  rebuildPropertyTour: async (id) => {
    const response = await api.post(`/admin/properties/${id}/rebuild-tour`);
    return response.data;
  },

  reviewPropertyMarketingVideo: async (id, asset_public_id, approved) => (await api.patch('/admin/properties/'+id+'/marketing-review',{asset_public_id,approved})).data,
  approveProperty: async (id) => {
    const response = await api.patch(`/admin/properties/${id}/approve`);
    return response.data;
  },

  rejectProperty: async (id) => {
    const response = await api.patch(`/admin/properties/${id}/reject`);
    return response.data;
  },

  getApplications: async (params = {}) => {
    const response = await api.get('/admin/applications', { params });
    return response.data;
  },

  getApplicationById: async (id) => {
    const response = await api.get(`/admin/applications/${id}`);
    return response.data;
  },

  approveApplication: async (id, reason) => {
    const response = await api.post(`/admin/applications/${id}/approve`, { reason });
    return response.data;
  },

  rejectApplication: async (id, reason) => {
    const response = await api.post(`/admin/applications/${id}/reject`, { reason });
    return response.data;
  },

  verifyLedgerIntegrity: async () => {
    const response = await api.get('/admin/ledger/verify');
    return response.data;
  },
};
