const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createNativePassportPhotoSource,
  getPassportPhotoFilename,
} = require('../src/utils/privatePassportPhoto.cjs');

test('native private photo requests include the bearer token and required app header', () => {
  assert.deepEqual(
    createNativePassportPhotoSource(
      '/uploads/passports/passport_42_face.jpg',
      'private-token',
      'https://rentalhub.com.ng/api/'
    ),
    {
      uri: 'https://rentalhub.com.ng/api/users/passport-photo/passport_42_face.jpg',
      headers: {
        Authorization: 'Bearer private-token',
        'X-RentalHub-Client': 'native',
      },
    }
  );
});

test('private photo loading rejects arbitrary URLs, malformed filenames, and missing sessions', () => {
  assert.equal(getPassportPhotoFilename('https://outside.invalid/passport.jpg'), 'passport.jpg');
  assert.equal(
    createNativePassportPhotoSource('https://outside.invalid/passport.jpg', 'token', 'https://api.test'),
    null
  );
  assert.equal(
    createNativePassportPhotoSource('/uploads/passports/passport_42_face.jpg', null, 'https://api.test'),
    null
  );
});
