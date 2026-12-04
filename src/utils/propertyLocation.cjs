const requestPropertyLocation = async (locationApi, timeoutMs = 15000) => {
  const permission = await locationApi.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') {
    const error = new Error('Location permission was not granted');
    error.code = permission.canAskAgain ? 'LOCATION_PERMISSION_DENIED' : 'LOCATION_PERMISSION_BLOCKED';
    throw error;
  }
  if (typeof locationApi.hasServicesEnabledAsync === 'function' && !(await locationApi.hasServicesEnabledAsync())) {
    const error = new Error('Turn on location services to use GPS.');
    error.code = 'LOCATION_SERVICES_DISABLED';
    throw error;
  }

  let timeoutId;
  try {
    const position = await Promise.race([
      locationApi.getCurrentPositionAsync({
        accuracy: locationApi.Accuracy.High,
        mayShowUserSettingsDialog: true,
      }),
      new Promise((_, reject) => {
        timeoutId = setTimeout(() => {
          const error = new Error('Location request timed out');
          error.code = 'LOCATION_TIMEOUT';
          reject(error);
        }, timeoutMs);
      }),
    ]);

    const { latitude, longitude } = position?.coords || {};
    if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
      const error = new Error('GPS returned an invalid location. Please retry or enter coordinates manually.');
      error.code = 'LOCATION_INVALID';
      throw error;
    }
    return {
      latitude,
      longitude,
      accuracy: Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : null,
    };
  } finally {
    clearTimeout(timeoutId);
  }
};

module.exports = { requestPropertyLocation };
