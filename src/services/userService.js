import api from './api';

export const userService = {
  getUserById: async (id) => {
    const response = await api.get(`/users/${id}`);
    return response.data;
  },

  updateProfile: async (payload) => {
    const response = await api.put('/users/profile', payload);
    return response.data;
  },

  changePassword: async (currentPassword, newPassword) => {
    const response = await api.put('/users/change-password', {
      current_password: currentPassword,
      new_password: newPassword,
    });
    return response.data;
  },

  getVerificationStatus: async () => {
    const response = await api.get('/users/verification/status');
    return response.data;
  },

  getRevalidationRequests: async () => {
    const response = await api.get('/users/credential-revalidations');
    return response.data;
  },

  submitRevalidation: async (requestId, payload) => {
    const response = await api.post(`/users/credential-revalidations/${requestId}/submit`, payload);
    return response.data;
  },

  addNin: async (payload) => {
    const response = await api.post('/users/identity/nin', payload);
    return response.data;
  },

  createLiveCaptureSession: async () => {
    const response = await api.post('/users/verification/live-capture/session');
    return response.data;
  },

  deleteAccount: async (password) => {
    const response = await api.delete('/users/account', {
      data: { password },
    });
    return response.data;
  },

  getSecurityDevices: async () => {
    const response = await api.get('/users/security/devices');
    return response.data;
  },

  revokeSecuritySession: async (sessionId) => {
    const response = await api.delete(`/users/security/sessions/${sessionId}`);
    return response.data;
  },

  removeSecurityDevice: async (deviceId) => {
    const response = await api.delete(`/users/security/devices/${deviceId}`);
    return response.data;
  },
};
