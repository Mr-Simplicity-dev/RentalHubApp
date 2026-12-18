const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createNativePassportPhotoSource,
  getPassportPhotoFilename,
  getUserPhotoValue,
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
      cache: 'force-cache',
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

test('backend photo forms are normalised to the authenticated API route', () => {
  const forms = [
    'passport_42_face.jpg',
    '/api/users/passport-photo/passport_42_face.jpg?v=2',
    'https://rentalhub.com.ng/api/users/passport-photo/passport_42_face.jpg',
    'uploads\\passports\\passport_42_face.jpg',
    { url: '/uploads/passports/passport_42_face.jpg' },
  ];
  for (const form of forms) {
    assert.equal(
      createNativePassportPhotoSource(form, 'token', 'https://api.test').uri,
      'https://api.test/users/passport-photo/passport_42_face.jpg',
      String(form && form.url || form)
    );
  }
  // Non-numeric ids and other image extensions are accepted.
  assert.ok(createNativePassportPhotoSource('passport_9f2c-uuid.png', 'token', 'https://api.test'));
  assert.ok(createNativePassportPhotoSource('passport-42.webp', 'token', 'https://api.test'));
  // A stored absolute URL never redirects the authenticated request.
  assert.equal(
    createNativePassportPhotoSource('https://outside.invalid/passport_42_face.jpg', 'token', 'https://api.test').uri,
    'https://api.test/users/passport-photo/passport_42_face.jpg'
  );
  // Non-image / traversal filenames are rejected.
  assert.equal(createNativePassportPhotoSource('passport_42_face.php', 'token', 'https://api.test'), null);
  assert.equal(createNativePassportPhotoSource('../passport_42_face.jpg.exe', 'token', 'https://api.test'), null);
});

test('user photo value accepts whichever field the backend populated', () => {
  assert.equal(getUserPhotoValue({ passport_photo_url: 'a' }), 'a');
  assert.equal(getUserPhotoValue({ avatar_url: 'b' }), 'b');
  assert.equal(getUserPhotoValue({ photo: { url: 'c' } }), 'c');
  assert.equal(getUserPhotoValue({}), null);
  assert.equal(getUserPhotoValue(null), null);
});

test('inline data images pass through and unsafe names stay rejected', () => {
  const dataUri = 'data:image/jpeg;base64,/9j/4AAQ';
  assert.deepEqual(createNativePassportPhotoSource(dataUri, null, 'https://api.test'), { uri: dataUri });
  assert.equal(createNativePassportPhotoSource('passport_42_face.svg', 'token', 'https://api.test'), null);
  assert.equal(createNativePassportPhotoSource('passport_..%2fsecret.jpg', 'token', 'https://api.test'), null);
  assert.equal(createNativePassportPhotoSource('', 'token', 'https://api.test'), null);
  assert.equal(createNativePassportPhotoSource(null, 'token', 'https://api.test'), null);
  assert.equal(getUserPhotoValue({ passport_photo_url: '', avatar_url: 'b' }), 'b');
});
