const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  clampPipPosition, snapPipPosition, isTapGesture, gridColumns, groupTiles, shouldKeepScreenAwake,
} = require('../src/utils/callVideoLayout.cjs');

const bounds = { pipWidth: 112, pipHeight: 150, stageWidth: 390, stageHeight: 844, topInset: 96, bottomInset: 150 };

test('PiP drag is clamped inside the stage, clear of top bar and controls', () => {
  assert.deepEqual(clampPipPosition({ x: -50, y: -50, ...bounds }), { x: 12, y: 108 });
  assert.deepEqual(clampPipPosition({ x: 9999, y: 9999, ...bounds }), { x: 266, y: 532 });
  assert.deepEqual(clampPipPosition({ x: 100, y: 300, ...bounds }), { x: 100, y: 300 });
});

test('PiP snaps to the nearest corner on release', () => {
  assert.deepEqual(snapPipPosition({ x: 30, y: 140 }, bounds), { x: 12, y: 108 });
  assert.deepEqual(snapPipPosition({ x: 240, y: 500 }, bounds), { x: 266, y: 532 });
  assert.deepEqual(snapPipPosition({ x: 240, y: 140 }, bounds), { x: 266, y: 108 });
  assert.deepEqual(snapPipPosition({ x: 30, y: 500 }, bounds), { x: 12, y: 532 });
});

test('tap swaps, drag does not', () => {
  assert.equal(isTapGesture({ dx: 2, dy: 3, durationMs: 120 }), true);
  assert.equal(isTapGesture({ dx: 40, dy: 0, durationMs: 120 }), false);
  assert.equal(isTapGesture({ dx: 0, dy: 0, durationMs: 900 }), false);
});

const videoStream = { getVideoTracks: () => [{ readyState: 'live', enabled: true }] };
const audioStream = { getVideoTracks: () => [] };

test('group tiles cover everyone up to the 5-person cap, audio-only included', () => {
  const people = [1, 2, 3, 4, 5, 6].map(id => ({ id, name: `Person ${id}` }));
  const tiles = groupTiles({ people, streams: { 2: videoStream, 3: audioStream }, localId: 1, localStream: videoStream, localVideoEnabled: true });
  assert.equal(tiles.length, 5);
  assert.deepEqual(tiles.map(tile => tile.id), [1, 2, 3, 4, 5]);
  assert.deepEqual(tiles.map(tile => tile.hasVideo), [true, true, false, false, false]);
  assert.equal(tiles[0].isLocal, true);
  assert.equal(gridColumns(1), 1);
  assert.equal(gridColumns(2), 2);
  assert.equal(gridColumns(5), 2);
});

test('screen awake is video-only: upgrade enables, downgrade/end/background releases', () => {
  const base = { connected: true, foreground: true };
  assert.equal(shouldKeepScreenAwake({ ...base }), false); // audio: screen may off, mic continues
  assert.equal(shouldKeepScreenAwake({ ...base, localVideoEnabled: true }), true);
  assert.equal(shouldKeepScreenAwake({ ...base, remoteVideo: true }), true);
  assert.equal(shouldKeepScreenAwake({ ...base, groupVideo: true }), true);
  assert.equal(shouldKeepScreenAwake({ ...base, screenSharing: true }), true);
  assert.equal(shouldKeepScreenAwake({ ...base, viewingSharedScreen: true }), true);
  assert.equal(shouldKeepScreenAwake({ connected: false, localVideoEnabled: true }), false); // ended
  assert.equal(shouldKeepScreenAwake({ ...base, foreground: false, localVideoEnabled: true }), false); // background
  assert.equal(shouldKeepScreenAwake({ ...base, minimized: true, localVideoEnabled: true }), false);
  assert.equal(shouldKeepScreenAwake({ ...base, onHold: true, localVideoEnabled: true }), false);
});

test('native keep-awake is wired on both platforms and proximity never blanks video', () => {
  const root = path.join(__dirname, '..');
  const android = fs.readFileSync(path.join(root, 'android/app/src/main/java/com/rentalhubng/RentalHubAudioRoutePackage.kt'), 'utf8');
  const ios = fs.readFileSync(path.join(root, 'ios/RentalHubMobile/RentalHubAudioRoute.m'), 'utf8');
  const overlay = fs.readFileSync(path.join(root, 'src/components/calls/NativeCallOverlay.js'), 'utf8');
  assert.match(android, /FLAG_KEEP_SCREEN_ON/);
  assert.match(android, /setVideoScreenAwake/);
  assert.match(android, /earpiece && !videoScreenAwake/);
  assert.match(ios, /setVideoScreenAwake/);
  assert.match(ios, /idleTimerDisabled = self\.callActive && self\.videoScreenAwake/);
  assert.match(ios, /proximityMonitoringEnabled = self\.callActive && earpiece && !video/);
  assert.match(overlay, /shouldKeepScreenAwake/);
  assert.match(overlay, /setVideoScreenAwake\(false\)/);
});
