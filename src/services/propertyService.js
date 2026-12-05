import api from './api';

export const propertyService = {
  // Location and state endpoints
  getStates: async () => {
    const response = await api.get('/properties/states');
    return response.data;
  },

  getLocationOptions: async () => {
    const response = await api.get('/property-utils/location-options');
    return response.data;
  },

  getPropertyAlertConfig: async (params = {}) => {
    const response = await api.get('/property-alerts/config', { params });
    return response.data;
  },

  // Public property endpoints
  browseProperties: async (page = 1, limit = 20) => {
    const response = await api.get('/properties/browse', {
      params: { page, limit },
    });
    return response.data;
  },

  searchProperties: async (filters) => {
    const response = await api.get('/properties/search', { params: filters });
    return response.data;
  },

  getFeaturedProperties: async (limit = 10) => {
    const response = await api.get('/properties/featured', { params: { limit } });
    return response.data;
  },

  getPropertyById: async (id) => {
    const response = await api.get(`/properties/${id}`);
    return response.data;
  },

  getFullPropertyDetails: async (id) => {
    const response = await api.get(`/properties/${id}/details`);
    return response.data;
  },

  // Favorite/save endpoints
  saveProperty: async (id) => {
    const response = await api.post(`/properties/${id}/save`);
    return response.data;
  },

  unsaveProperty: async (id) => {
    const response = await api.delete(`/properties/${id}/save`);
    return response.data;
  },

  getSavedProperties: async (params) => {
    const response = await api.get('/properties/user/saved', { params });
    return response.data;
  },

  // A property photo must be provably live. The server hands out a one-use
  // ticket per capture, and rejects the listing unless the number of tickets
  // matches the number of photos — the same contract the web camera uses.
  createLiveCaptureSession: async () => {
    const response = await api.post('/properties/image-capture-session');
    return response.data;
  },

  stagePhoto: async (photo, token) => {
    const data = new FormData();
    data.append('capture_token', token);
    data.append('photos', { uri: photo.uri || photo, type: photo.type || 'image/jpeg', name: photo.fileName || 'photo.jpg' });
    return (await api.post('/properties/live-capture/photo', data, {headers:{'Content-Type':'multipart/form-data'}})).data;
  },

  getSubmission: async (key) => (await api.get(`/properties/submissions/${encodeURIComponent(key)}`)).data,

  // Landlord property management
  createProperty: async (propertyData, config = {}) => {
    const formData = new FormData();
    
    // Add all property data
    Object.keys(propertyData).forEach(key => {
      if (key === 'images' && Array.isArray(propertyData[key])) {
        propertyData[key].forEach((image, index) => {
          formData.append('images', {
            uri: image.uri || image,
            type: image.type || 'image/jpeg',
            name: image.fileName || `photo_${index}.jpg`,
          });
        });
      } else if (key === 'video' && propertyData[key]) {
        formData.append('video', {
          uri: propertyData[key].uri || propertyData[key],
          type: propertyData[key].type || 'video/mp4',
          name: propertyData[key].fileName || 'video.mp4',
        });
      } else if (key === 'amenities' && Array.isArray(propertyData[key])) {
        formData.append(key, JSON.stringify(propertyData[key]));
      } else if (key === 'structured_features' && propertyData[key] && typeof propertyData[key] === 'object') {
        formData.append(key, JSON.stringify(propertyData[key]));
      } else if (propertyData[key] !== undefined && propertyData[key] !== null) {
        formData.append(key, propertyData[key]);
      }
    });

    const response = await api.post('/properties', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      ...config,
    });
    return response.data;
  },

  uploadClips: async (propertyId, clips, captureTokens = [], shotKeys = []) => {
    if (clips.length > 1) {
      const results = [];
      for (let i = 0; i < clips.length; i++) {
        const result = await propertyService.uploadClips(propertyId, [clips[i]], [captureTokens[i]], shotKeys.length ? [shotKeys[i]] : []);
        if (!result.success) return result;
        results.push(...(Array.isArray(result.data) ? result.data : []));
      }
      return { success: true, data: results };
    }
    const formData = new FormData();
    formData.append('image_capture_source', 'live_camera');
    formData.append('image_capture_tokens', JSON.stringify(captureTokens));
    formData.append('clip_shot_keys', JSON.stringify(shotKeys));
    clips.forEach((clip, index) => {
      formData.append('clips', {
        uri: clip.uri || clip,
        type: clip.type || 'video/mp4',
        name: clip.fileName || clip.name || `property-clip-${index + 1}.mp4`,
      });
    });

    const response = await api.post(`/properties/${propertyId}/clips`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  updateProperty: async (id, propertyData) => {
    const response = await api.put(`/properties/${id}`, propertyData);
    return response.data;
  },

  deleteProperty: async (id) => {
    const response = await api.delete(`/properties/${id}`);
    return response.data;
  },

  uploadPhotos: async (propertyId, images, config = {}) => {
    const formData = new FormData();
    images.forEach((image, index) => {
      formData.append('photos', {
        uri: image.uri || image,
        type: image.type || 'image/jpeg',
        name: image.fileName || `photo_${index}.jpg`,
      });
    });

    const response = await api.post(`/properties/${propertyId}/photos`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      ...config,
    });
    return response.data;
  },

  deletePhoto: async (propertyId, photoId) => {
    const response = await api.delete(`/properties/${propertyId}/photos/${photoId}`);
    return response.data;
  },

  getMyProperties: async (params) => {
    const response = await api.get('/properties/landlord/my-properties', { params });
    return response.data;
  },

  toggleAvailability: async (id, isAvailable) => {
    const response = await api.patch(`/properties/${id}/availability`, typeof isAvailable==='boolean'?{is_available:isAvailable}:{});
    return response.data;
  },

  unlistProperty: async (id) => {
    const response = await api.patch(`/properties/${id}/unlist`);
    return response.data;
  },

  // Review endpoints
  addReview: async (propertyId, reviewData) => {
    const response = await api.post(`/properties/${propertyId}/review`, reviewData);
    return response.data;
  },

  getPropertyReviews: async (propertyId, params) => {
    const response = await api.get(`/properties/${propertyId}/reviews`, { params });
    return response.data;
  },

  // Property statistics
  getPropertyStats: async (propertyId) => {
    const response = await api.get(`/properties/${propertyId}/stats`);
    return response.data;
  },

  // Property utility endpoints
  getPopularLocations: async (limit = 10) => {
    const response = await api.get('/property-utils/popular-locations', {
      params: { limit },
    });
    return response.data;
  },

  getSimilarProperties: async (propertyId, limit = 5) => {
    const response = await api.get(`/property-utils/similar/${propertyId}`, {
      params: { limit },
    });
    return response.data;
  },

  getRecommendations: async (limit = 10) => {
    const response = await api.get('/property-utils/recommendations', {
      params: { limit },
    });
    return response.data;
  },

  // Property alerts
  requestPropertyAlert: async (requestData) => {
    const response = await api.post('/property-alerts/request', requestData);
    return response.data;
  },

  completePropertyAlertRequest: async (reference) => {
    const response = await api.post(`/property-alerts/request/complete/${reference}`);
    return response.data;
  },

  analyzeDamagePhoto: async (photo, config = {}) => {
    const formData = new FormData();
    formData.append('photos', {
      uri: photo.uri,
      type: photo.type || 'image/jpeg',
      name: photo.fileName || `damage-${Date.now()}.jpg`,
    });

    const response = await api.post('/properties/damage-analysis', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      ...config,
    });
    return response.data;
  },

  // Damage report endpoints
  saveDamageReport: async (propertyId, damageData, config = {}) => {
    const formData = new FormData();
    
    // Add damage data
    Object.keys(damageData).forEach(key => {
      if (key === 'photos' && Array.isArray(damageData[key])) {
        damageData[key].forEach((photo, index) => {
          formData.append('photos', {
            uri: photo.uri || photo,
            type: photo.type || 'image/jpeg',
            name: photo.fileName || `damage_photo_${index}.jpg`,
          });
        });
      } else if (damageData[key] !== undefined && damageData[key] !== null) {
        formData.append(key, damageData[key]);
      }
    });

    const response = await api.post(`/properties/${propertyId}/damage-report`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      ...config,
    });
    return response.data;
  },

  getDamageReports: async (propertyId) => {
    const response = await api.get(`/properties/${propertyId}/damage-reports`);
    return response.data;
  },

  getLatestPublishedDamageReport: async (propertyId) => {
    const response = await api.get(
      `/damage-reports/properties/${propertyId}/damage-report/latest-published`
    );
    return response.data;
  },

  // Property users for disputes
  getPropertyUsers: async (propertyId) => {
    const response = await api.get(`/properties/${propertyId}/users`);
    return response.data;
  },

};
