const getPassportPhotoFilename = (photo) =>
  String(photo || '').replace(/\\/g, '/').split('/').pop() || '';

const createNativePassportPhotoSource = (photo, token, apiBaseUrl) => {
  const filename = getPassportPhotoFilename(photo);
  if (!token || !/^passport_\d+_[A-Za-z0-9_.-]+$/.test(filename)) return null;

  return {
    uri: `${String(apiBaseUrl).replace(/\/+$/, '')}/users/passport-photo/${encodeURIComponent(filename)}`,
    headers: {
      Authorization: `Bearer ${token}`,
      'X-RentalHub-Client': 'native',
    },
  };
};

module.exports = {
  createNativePassportPhotoSource,
  getPassportPhotoFilename,
};
