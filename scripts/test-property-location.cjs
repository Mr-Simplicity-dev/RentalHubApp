const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { requestPropertyLocation } = require('../src/utils/propertyLocation.cjs');

test('listing entry defers native map and camera until requested, and checks Android manifest configuration', () => {
  const read = (file) => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
  const screen = read('src/screens/dashboard/AddPropertyScreen.js');
  assert.match(screen, /\[mapOpen, setMapOpen\] = useState\(false\)/);
  assert.match(screen, /NativeModules\.RentalHubUpdate\?\.hasGoogleMapsKey\?\.\(\)/);
  assert.match(screen, /\{mapAvailable && mapOpen \? \(\s*<View>\s*<MapView/);
  assert.match(screen, /onMapLoaded=\{/);
  assert.match(screen, /setMapTimedOut\(true\)/);
  assert.match(screen, /animateToRegion\(mapRegion/);
  assert.match(screen, /full_address: form.full_address.trim\(\) \|\| undefined/);
  assert.match(screen, /\{validMapCoordinates\(form.latitude, form.longitude\) \? \(/);
  assert.match(screen, /\{captureOpen && <LivePropertyCapture/);
  assert.match(read('android/app/src/main/AndroidManifest.xml'), /com.google.android.geo.API_KEY.*rentalHubMapsApiKey/);
  assert.match(read('android/app/build.gradle'), /manifestPlaceholders\["rentalHubMapsApiKey"\]/);
  assert.match(read('android/app/src/main/java/com/rentalhubng/RentalHubUpdateModule.kt'), /fun hasGoogleMapsKey[\s\S]*GET_META_DATA[\s\S]*promise.resolve\(key.isNotBlank\(\)\)/);
});

test('accepts a GPS fix and preserves its accuracy', async () => {
  const locationApi = {
    Accuracy: { High: 6 },
    requestForegroundPermissionsAsync: async () => ({ status: 'granted' }),
    getCurrentPositionAsync: async (options) => {
      assert.equal(options.accuracy, 6);
      return { coords: { latitude: 6.52, longitude: 3.38, accuracy: 18 } };
    },
  };

  assert.deepEqual(await requestPropertyLocation(locationApi), {
    latitude: 6.52,
    longitude: 3.38,
    accuracy: 18,
  });
});

test('denied or permanently blocked location permission never returns a coordinate', async () => {
  for (const canAskAgain of [true, false]) {
    const locationApi = {
      requestForegroundPermissionsAsync: async () => ({ status: 'denied', canAskAgain }),
      getCurrentPositionAsync: async () => assert.fail('GPS must not run after permission denial'),
    };
    await assert.rejects(requestPropertyLocation(locationApi), {
      code: canAskAgain ? 'LOCATION_PERMISSION_DENIED' : 'LOCATION_PERMISSION_BLOCKED',
    });
  }
});

test('a slow GPS request returns a clear timeout and can be retried', async () => {
  const locationApi = {
    Accuracy: { High: 6 },
    requestForegroundPermissionsAsync: async () => ({ status: 'granted' }),
    getCurrentPositionAsync: () => new Promise(() => {}),
  };

  await assert.rejects(requestPropertyLocation(locationApi, 1), {
    code: 'LOCATION_TIMEOUT',
  });
});

test('disabled location services and invalid GPS fixes cannot fill the listing', async () => {
  const base = { requestForegroundPermissionsAsync: async () => ({status:'granted'}), Accuracy:{High:6} };
  await assert.rejects(requestPropertyLocation({...base, hasServicesEnabledAsync:async()=>false}), {code:'LOCATION_SERVICES_DISABLED'});
  await assert.rejects(requestPropertyLocation({...base, getCurrentPositionAsync:async()=>({coords:{latitude:999,longitude:9}})}), {code:'LOCATION_INVALID'});
});
