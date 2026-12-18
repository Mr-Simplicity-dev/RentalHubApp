// Private passport/profile photo handling (audit item 18).
//
// The backend has returned the photo in several forms over time, e.g.
//   passport_42_face.jpg
//   /uploads/passports/passport_42_face.jpg
//   https://rentalhub.com.ng/api/users/passport-photo/passport_42_face.jpg
//   /api/users/passport-photo/passport_42_face.jpg?v=2
//   uploads\passports\passport_42_face.jpg   (windows separators)
//   passport_<uuid>.jpg / passport-42.png    (non-numeric ids)
// All of them are normalised to just the filename, and the request is
// always rebuilt against our own API base with the bearer token, so a
// stored value can never point the authenticated request at another host.
// Filenames that are not recognisably passport photos are still rejected.

const PASSPORT_FILENAME_PATTERN = /^passport[_-][A-Za-z0-9][A-Za-z0-9_.-]*$/i;

const unwrapPhotoValue = (photo) => {
  if (!photo) return '';
  if (typeof photo === 'object') {
    return unwrapPhotoValue(
      photo.url || photo.uri || photo.path || photo.filename || photo.file_name || ''
    );
  }
  return String(photo).trim();
};

const getPassportPhotoFilename = (photo) => {
  const raw = unwrapPhotoValue(photo);
  if (!raw) return '';
  const withoutQuery = raw.split(/[?#]/)[0];
  const lastSegment = withoutQuery.replace(/\\/g, '/').split('/').filter(Boolean).pop() || '';
  try {
    return decodeURIComponent(lastSegment);
  } catch {
    return lastSegment;
  }
};

const isValidPassportPhotoFilename = (filename) => {
  const name = String(filename || '');
  return (
    PASSPORT_FILENAME_PATTERN.test(name) &&
    !name.includes('..') &&
    // Extension, when present, must be an image extension.
    (!/\.[A-Za-z0-9]+$/.test(name) || /\.(jpe?g|png|webp|heic|heif)$/i.test(name))
  );
};

const createNativePassportPhotoSource = (photo, token, apiBaseUrl) => {
  const raw = unwrapPhotoValue(photo);
  if (!raw) return null;

  // Inline image data needs no authenticated request.
  if (/^data:image\/[a-z0-9.+-]+;base64,/i.test(raw)) {
    return { uri: raw };
  }

  const filename = getPassportPhotoFilename(raw);
  if (isValidPassportPhotoFilename(filename)) {
    if (!token) return null;
  } else {
    // Non-passport profile photos (avatar_url/photo_url forms): only ever
    // load them from our own API origin, and never attach the bearer token
    // to a plain image URL. Anything else is rejected to initials.
    try {
      const apiOrigin = new URL(String(apiBaseUrl)).origin;
      const candidate = new URL(raw, `${apiOrigin}/`);
      if (
        candidate.origin === apiOrigin &&
        /\.(jpe?g|png|webp|heic|heif)$/i.test(candidate.pathname)
      ) {
        return { uri: candidate.toString(), cache: 'force-cache' };
      }
    } catch {
      return null;
    }
    return null;
  }

  return {
    uri: `${String(apiBaseUrl).replace(/\/+$/, '')}/users/passport-photo/${encodeURIComponent(filename)}`,
    headers: {
      Authorization: `Bearer ${token}`,
      'X-RentalHub-Client': 'native',
    },
    // Filenames change on re-upload, so force-cache is safe and keeps the
    // avatar visible offline / on weak networks.
    cache: 'force-cache',
  };
};

// Accept whichever field the backend populated for this user/role.
const USER_PHOTO_FIELDS = [
  'passport_photo_url',
  'passport_photo',
  'live_photo_url',
  'profile_photo_url',
  'profile_photo',
  'avatar_url',
  'avatar',
  'photo_url',
  'photo',
  'picture_url',
  'image_url',
];

const getUserPhotoValue = (user) => {
  if (!user || typeof user !== 'object') return null;
  for (const field of USER_PHOTO_FIELDS) {
    const value = unwrapPhotoValue(user[field]);
    if (value) return value;
  }
  return null;
};

module.exports = {
  createNativePassportPhotoSource,
  getPassportPhotoFilename,
  getUserPhotoValue,
  isValidPassportPhotoFilename,
};
