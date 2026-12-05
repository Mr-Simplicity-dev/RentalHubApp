const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  cleanupCameraRecording,
  resolveCaptureModeSelection,
} = require('../src/utils/livePropertyCapture.cjs');

test('selecting the active camera mode keeps the shutter ready and does not ask for microphone access', async () => {
  let permissionRequests = 0;
  const result = await resolveCaptureModeSelection({
    currentMode: 'photo',
    nextMode: 'photo',
    microphoneGranted: false,
    requestMicrophonePermission: async () => {
      permissionRequests += 1;
      return { granted: false, canAskAgain: true };
    },
  });

  assert.deepEqual(result, {
    status: 'unchanged',
    mode: 'photo',
    cameraNeedsRemount: false,
  });
  assert.equal(permissionRequests, 0);
});

test('denied microphone permission leaves photo mode and camera readiness unchanged', async () => {
  const result = await resolveCaptureModeSelection({
    currentMode: 'photo',
    nextMode: 'clip',
    microphoneGranted: false,
    requestMicrophonePermission: async () => ({ granted: false, canAskAgain: true }),
  });

  assert.deepEqual(result, {
    status: 'denied',
    mode: 'photo',
    cameraNeedsRemount: false,
  });
});

test('repeated photo and clip mode changes remount only after permission is granted', async () => {
  let mode = 'photo';
  let remounts = 0;
  const requestMicrophonePermission = async () => ({ granted: true });

  for (const nextMode of ['photo', 'clip', 'photo', 'clip', 'photo']) {
    const result = await resolveCaptureModeSelection({
      currentMode: mode,
      nextMode,
      microphoneGranted: false,
      requestMicrophonePermission,
    });
    mode = result.mode;
    if (result.cameraNeedsRemount) remounts += 1;
  }

  assert.equal(mode, 'photo');
  assert.equal(remounts, 4);
});

test('closing or unmounting clears the timer and stops an active recording once', () => {
  const cleared = [];
  const stopped = [];
  const clipTimerRef = { current: 13 };
  const recordingRef = { current: true };
  const cameraRef = { current: { stopRecording: () => stopped.push(true) } };
  const recordingCancelledRef = { current: false };
  const cleanup = () => cleanupCameraRecording({
    clipTimerRef,
    recordingRef,
    cameraRef,
    recordingCancelledRef,
    clearTimer: (timer) => cleared.push(timer),
  });

  assert.equal(cleanup(), null);
  assert.equal(cleanup(), null);
  assert.deepEqual(cleared, [13]);
  assert.deepEqual(stopped, [true]);
  assert.equal(clipTimerRef.current, null);
  assert.equal(recordingCancelledRef.current, true);
  assert.equal(recordingRef.current, false);
});

test('the camera modal resets to photo mode when it closes and reopens', () => {
  const source = fs.readFileSync(
    path.join(__dirname, '../src/components/properties/LivePropertyCapture.js'),
    'utf8'
  );
  assert.match(source, /if \(!visible\) \{[\s\S]*?setReady\(false\);[\s\S]*?setMode\('photo'\);/);
  assert.match(source, /cleanupCameraRecording\(\{[\s\S]*?recordingCancelledRef,[\s\S]*?\}\)/);
});

test('photo-to-clip capture releases old preview, has a bounded retry and invites optional clips', () => {
  const screen = fs.readFileSync(path.join(__dirname, '../src/components/properties/LivePropertyCapture.js'), 'utf8');
  assert.match(screen, /setTimeout\(\(\) => setCameraMounted\(true\), 350\)/);
  assert.match(screen, /setCameraMounted\(false\)/);
  assert.match(screen, /Camera preview could not start\. Retry camera/);
  assert.match(screen, /All eight photos captured/);
  assert.match(screen, /Record optional clips/);
  assert.match(screen, /captureExpiresAt/);
});

test('a saved property retries clips without creating another listing or requiring its old photos', async () => {
  const source = fs.readFileSync(path.join(__dirname, '../src/screens/dashboard/AddPropertyScreen.js'), 'utf8');
  const start = source.indexOf('  const retryOptionalClips = async');
  const end = source.indexOf('\n  return (', start);
  const uploaded = [], navigated = [], errors = [];
  const context = {
    createdPropertyId: 42,
    clips: [{ uri: 'file:///clip.mp4' }],
    clipCaptureTokens: ['clip-ticket'],
    missingMedia: [],
    submitInProgress: { current: false },
    setLoading: () => {}, ui: value => value,
    Toast: { show: value => errors.push(value) },
    getErrorMessage: error => error.message,
    navigation: { navigate: route => navigated.push(route) },
    draft: { clear: async () => true },
    propertyService: {
      createProperty: async () => { throw new Error('A retry must not create another property'); },
      uploadClips: async (...args) => { uploaded.push(args); return { success: true }; },
    },
  };
  const vm = require('node:vm');
  const submit = vm.runInNewContext(`${source.slice(start, end)}\nhandleSubmit`, context);
  await submit();
  assert.equal(uploaded.length, 1);
  assert.equal(uploaded[0][0], 42);
  assert.deepEqual(navigated, ['MyProperties']);
  assert.equal(errors[0].type, 'success');
  context.clips = [];
  context.clipCaptureTokens = [];
  await submit();
  assert.equal(uploaded.length, 1);
  assert.deepEqual(navigated, ['MyProperties', 'MyProperties']);
});
