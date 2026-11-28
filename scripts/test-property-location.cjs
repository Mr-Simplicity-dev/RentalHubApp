const test = require('node:test');
const assert = require('node:assert/strict');
const { requestPropertyLocation } = require('../src/utils/propertyLocation.cjs');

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
