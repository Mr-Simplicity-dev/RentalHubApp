const requestPropertyLocation = async (locationApi, timeoutMs = 15000) => {
  const permission = await locationApi.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') {
    const error = new Error('Location permission was not granted');
    error.code = permission.canAskAgain ? 'LOCATION_PERMISSION_DENIED' : 'LOCATION_PERMISSION_BLOCKED';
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

    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      accuracy: Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : null,
    };
  } finally {
    clearTimeout(timeoutId);
  }
};

module.exports = { requestPropertyLocation };
