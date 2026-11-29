import api from './api';

export const listingAssistanceService = {
  getStatus: async () => {
    const response = await api.get('/listing-assistance/requests/mine');
    return response.data;
  },

  createRequest: async ({
    stateId,
    lgaName,
    propertyId = null,
    paymentMethod = null,
    paymentConsent = false,
    consentedAmount = null,
  }) => {
    const response = await api.post('/listing-assistance/requests', {
      stateId,
      lgaName,
      ...(propertyId ? { propertyId } : {}),
      ...(paymentMethod ? { paymentMethod } : {}),
      paymentConsent,
      ...(consentedAmount !== null ? { consentedAmount } : {}),
    });
    return response.data;
  },
};
