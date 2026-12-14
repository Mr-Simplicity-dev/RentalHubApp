import api from './api';

export const superAdminService = {
  // ===================== USERS =====================
  getUsers: async (search = '') => {
    const response = await api.get('/super/users', { params: { search } });
    return response.data;
  },

  banUser: async (id, reason) => {
    const response = await api.patch(`/super/users/${id}/ban`, { reason });
    return response.data;
  },

  unbanUser: async (id) => {
    const response = await api.patch(`/super/users/${id}/unban`);
    return response.data;
  },

  deleteUser: async (id, reason) => {
    const response = await api.delete(`/super/users/${id}`, { data: { reason } });
    return response.data;
  },

  promoteUser: async (id, reason) => {
    const response = await api.patch(`/super/users/${id}/promote`, { reason });
    return response.data;
  },

  bulkUserAction: async (ids, action, reason) => {
    const response = await api.post('/super/users/bulk', { ids, action, reason });
    return response.data;
  },

  impersonateAdmin: async (id) => {
    const response = await api.post(`/super/admins/${id}/impersonate`);
    return response.data;
  },

  // ===================== PROPERTIES =====================
  getProperties: async () => {
    const response = await api.get('/super/properties');
    return response.data;
  },

  unlistProperty: async (id, reason) => {
    const response = await api.patch(`/super/properties/${id}/unlist`, { reason });
    return response.data;
  },

  featureProperty: async (id, reason) => {
    const response = await api.patch(`/super/properties/${id}/feature`, { reason });
    return response.data;
  },

  unfeatureProperty: async (id, reason) => {
    const response = await api.patch(`/super/properties/${id}/unfeature`, { reason });
    return response.data;
  },

  bulkPropertyAction: async (ids, action, reason) => {
    const response = await api.post('/super/properties/bulk', { ids, action, reason });
    return response.data;
  },

  // ===================== IDENTITY VERIFICATIONS =====================
  getVerifications: async (params = {}) => {
    const response = await api.get('/super/verifications', { params });
    return response.data;
  },

  reviewIdentityFlag: async (id,flagId,note) => { const response=await api.patch(`/admin/users/${id}/identity-flags/${flagId}/review`,{note});return response.data; },
  approveVerification: async (id, reviewNote) => {
    const response = await api.patch(`/super/verifications/${id}/approve`, {review_note:reviewNote});
    return response.data;
  },

  sendVerificationReminder: async (id, message) => {
    const response = await api.post(`/super/users/${id}/verification-reminder`, { message });
    return response.data;
  },

  rejectVerification: async (id, reviewNote) => {
    const response = await api.patch(`/super/verifications/${id}/reject`, {
      review_note: reviewNote,
    });
    return response.data;
  },

  deleteRejectedVerification: async (id, reason) => {
    const response = await api.delete(`/super/verifications/${id}`, { data: { reason } });
    return response.data;
  },

  getAdminsPerformance: async () => {
    const response = await api.get('/super/admins/performance');
    return response.data;
  },

  getAdminStateUsers: async (adminId) => {
    const response = await api.get(`/super/admins/${adminId}/state-users`);
    return response.data;
  },

  updateAdminJurisdiction: async (adminId, assignedState, assignedCity, reason) => {
    const response = await api.patch(`/super/admins/${adminId}/jurisdiction`, {
      assigned_state: assignedState,
      assigned_city: assignedCity,
      reason,
    });
    return response.data;
  },

  // ===================== ANALYTICS =====================
      getAnalytics: async (range = 'all') => {
        const response = await api.get('/super/analytics', { params: { range } });
        return response.data;
      },

  // ===================== REPORTS =====================
  getReports: async () => {
    const response = await api.get('/super/reports');
    return response.data;
  },

  updateReportStatus: async (id, status, note) => {
    const response = await api.patch(`/super/reports/${id}`, { status, note });
    return response.data;
  },

  resolveReport: async (id, note) => {
    const response = await api.patch(`/super/reports/${id}/resolve`, { note });
    return response.data;
  },

  // ===================== AUDIT LOGS =====================
  getLogs: async () => {
    const response = await api.get('/super/logs');
    return response.data;
  },

  getAdminMonitor: async (params = {}) => {
    const response = await api.get('/super/admin-monitor', { params });
    return response.data;
  },

  // ===================== BROADCASTS =====================
  getBroadcasts: async () => {
    const response = await api.get('/super/broadcasts');
    return response.data;
  },

  createBroadcast: async (payload) => {
    const response = await api.post('/super/broadcasts', payload);
    return response.data;
  },

  // ===================== FEATURE FLAGS =====================
  getFlags: async () => {
    const response = await api.get('/super/flags');
    return response.data;
  },

  updateFlag: async (key, enabled, reason) => {
    const response = await api.patch(`/super/flags/${key}`, { enabled, reason });
    return response.data;
  },

  // ===================== PRICING RULES =====================
  getPricingRules: async () => {
    const response = await api.get('/super/pricing-rules');
    return response.data;
  },

  createPricingRule: async (payload) => {
    const response = await api.post('/super/pricing-rules', payload);
    return response.data;
  },

  updatePricingRule: async (ruleId, payload) => {
    const response = await api.patch(`/super/pricing-rules/${ruleId}`, payload);
    return response.data;
  },

  deletePricingRule: async (ruleId) => {
    const response = await api.delete(`/super/pricing-rules/${ruleId}`);
    return response.data;
  },

  // ===================== REGISTRATION ACCESS RULES =====================
  getRegistrationAccessRules: async () => {
    const response = await api.get('/super/registration-access-rules');
    return response.data;
  },

  createRegistrationAccessRule: async (payload) => {
    const response = await api.post('/super/registration-access-rules', payload);
    return response.data;
  },

  updateRegistrationAccessRule: async (ruleId, payload) => {
    const response = await api.patch(`/super/registration-access-rules/${ruleId}`, payload);
    return response.data;
  },

  deleteRegistrationAccessRule: async (ruleId) => {
    const response = await api.delete(`/super/registration-access-rules/${ruleId}`);
    return response.data;
  },

  // ===================== AD SPACES =====================
  getAdSpaces: async () => {
    const response = await api.get('/super/ad-spaces');
    return response.data;
  },

  createAdSpace: async (payload) => {
    const response = await api.post('/super/ad-spaces', payload);
    return response.data;
  },

  updateAdSpace: async (adId, payload) => {
    const response = await api.patch(`/super/ad-spaces/${adId}`, payload);
    return response.data;
  },

  deleteAdSpace: async (adId) => {
    const response = await api.delete(`/super/ad-spaces/${adId}`);
    return response.data;
  },

  // ===================== PLATFORM AGENTS =====================
  getPlatformAgents: async () => {
    const response = await api.get('/super/platform-agents');
    return response.data;
  },

  createManualPlatformAgent: async (payload) => {
    const response = await api.post('/super/platform-agents/manual', payload);
    return response.data;
  },

  updatePlatformAgent: async (agentId, payload) => {
    const response = await api.patch(`/super/platform-agents/${agentId}`, payload);
    return response.data;
  },

  deletePlatformAgent: async (agentId) => {
    const response = await api.delete(`/super/platform-agents/${agentId}`);
    return response.data;
  },

  // ===================== FRAUD FLAGS =====================
  getFraudFlags: async () => {
    const response = await api.get('/super/fraud');
    return response.data;
  },

  resolveFraudFlag: async (id, note) => {
    const response = await api.patch(`/super/fraud/${id}/resolve`, { note });
    return response.data;
  },

  // ===================== PLATFORM LAWYERS =====================
  getPlatformLawyers: async () => {
    const response = await api.get('/super/platform-lawyers');
    return response.data;
  },

  createManualPlatformLawyer: async (payload) => {
    const response = await api.post('/super/platform-lawyers/manual', payload);
    return response.data;
  },

  resendPlatformLawyerInvite: async (lawyerId) => {
    const response = await api.post(`/super/platform-lawyers/${lawyerId}/resend-invite`);
    return response.data;
  },

  updatePlatformLawyer: async (lawyerId, payload) => {
    const response = await api.patch(`/super/platform-lawyers/${lawyerId}`, payload);
    return response.data;
  },

  deletePlatformLawyer: async (lawyerId, reason) => {
    const response = await api.delete(`/super/platform-lawyers/${lawyerId}`, {
      data: { reason },
    });
    return response.data;
  },

  createPlatformLawyerRecruitmentBroadcast: async (payload) => {
    const response = await api.post('/super/platform-lawyers/broadcast', payload);
    return response.data;
  },

  approvePlatformLawyerApplication: async (applicationId, reviewNote) => {
    const response = await api.patch(`/super/platform-lawyers/applications/${applicationId}/approve`, {
      review_note: reviewNote,
    });
    return response.data;
  },

  rejectPlatformLawyerApplication: async (applicationId, reviewNote) => {
    const response = await api.patch(`/super/platform-lawyers/applications/${applicationId}/reject`, {
      review_note: reviewNote,
    });
    return response.data;
  },

  // ===================== LAWYER ACTIVITIES =====================
  getLawyerActivities: async (timeRange = '7days') => {
    const response = await api.get('/super/lawyer-activities', {
      params: { time_range: timeRange },
    });
    return response.data;
  },

  // ===================== PENDING ADMIN APPROVALS =====================
  getPendingAdmins: async () => {
    const response = await api.get('/super/pending-admins');
    return response.data;
  },

  approvePendingAdmin: async (id) => {
    const response = await api.patch(`/super/pending-admins/${id}/approve`);
    return response.data;
  },

  rejectPendingAdmin: async (id, decisionNote) => {
    const response = await api.patch(`/super/pending-admins/${id}/reject`, {
      decision_note: decisionNote,
    });
    return response.data;
  },

  // ===================== SFA DELEGATION PERMISSIONS =====================
  getSFAPermissions: async () => {
    const response = await api.get('/super/sfa-permissions');
    return response.data;
  },

  updateSFAPermission: async (sfaId, permissions) => {
    const response = await api.patch(`/super/sfa-permissions/${sfaId}`, permissions);
    return response.data;
  },

  // ===================== SUPER ADMIN DIRECT WITHDRAWAL =====================
  withdrawDirect: async (payload) => {
    const response = await api.post('/super/withdraw/direct', payload);
    return response.data;
  },

  // ===================== SECURITY DEVICES =====================
  getSecurityDevices: async (params = {}) => {
    const response = await api.get('/super/security-devices', { params });
    return response.data;
  },

  revokeSecuritySession: async (sessionId) => {
    const response = await api.delete(`/super/security-devices/sessions/${sessionId}`);
    return response.data;
  },

  removeSecurityDevice: async (deviceId) => {
    const response = await api.delete(`/super/security-devices/app-devices/${deviceId}`);
    return response.data;
  },
};
