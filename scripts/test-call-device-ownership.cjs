const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const {
  answeredOnAnotherDevice,
  callRecordDurationSeconds,
  elapsedCallSeconds,
  isCallOwner,
  isConnectedCallStatus,
  isPassiveCall,
  normalizeCallStatus,
} = require('../src/utils/callDeviceOwnership.cjs');

const read = (relative) => fs.readFileSync(path.resolve(__dirname, '..', relative), 'utf8');

test('counter runs for every connected status alias, audio or video', () => {
  for (const status of ['accepted', 'answered', 'connected', 'in_call', 'active']) {
    assert.equal(isConnectedCallStatus(status), true, status);
    assert.equal(normalizeCallStatus(status), 'accepted', status);
  }
  for (const status of ['ringing', 'ended', 'rejected', 'missed', 'answered_elsewhere']) {
    assert.equal(isConnectedCallStatus(status), false, status);
  }
  const started = Date.parse('2026-12-17T12:00:00Z');
  assert.equal(elapsedCallSeconds({ acceptedAt: '2026-12-17T12:00:00Z' }, started + 65_000), 65);
  assert.equal(elapsedCallSeconds({}, started + 5_000, started), 5);
  assert.equal(elapsedCallSeconds({}, started), 0);
});

test('overlay timer effect is declared after callId/callStatus so it re-runs on pickup', () => {
  const overlay = read('src/components/calls/NativeCallOverlay.js');
  const declarations = overlay.indexOf('const callStatus = activeCall?.status;');
  const timer = overlay.indexOf('setInterval(tick, 1000)');
  assert.ok(declarations > -1 && timer > declarations);
  assert.match(overlay, /\[callId, callConnected, callAcceptedAt\]/);
  assert.match(overlay, /return \(\) => clearInterval\(id\)/);
});

test('first answer wins: only the answering or initiating device owns media', () => {
  const incoming = { direction: 'incoming', status: 'accepted', answeredByDeviceId: 'phone-a' };
  assert.equal(isCallOwner(incoming, 'phone-a'), true);
  assert.equal(isCallOwner(incoming, 'tablet-b'), false);
  assert.equal(answeredOnAnotherDevice({ direction: 'incoming' }, incoming, 'tablet-b'), true);
  assert.equal(answeredOnAnotherDevice({ direction: 'incoming' }, incoming, 'phone-a'), false);
  // The caller is never passive when the receiver answers.
  assert.equal(answeredOnAnotherDevice({ direction: 'outgoing' }, incoming, 'caller-phone'), false);
  assert.equal(isCallOwner({ direction: 'outgoing', callerDeviceId: 'caller-phone' }, 'caller-phone'), true);
  assert.equal(isCallOwner({ direction: 'outgoing', callerDeviceId: 'caller-phone' }, 'caller-tablet'), false);
  // Legacy backend with no owner ids keeps single-device behaviour.
  assert.equal(isCallOwner({ direction: 'incoming', status: 'accepted' }, 'phone-a'), true);
  assert.equal(isPassiveCall({ status: 'answered_elsewhere' }), true);
  assert.equal(isCallOwner({ status: 'answered_elsewhere', passive: true }, 'phone-a'), false);
});

test('realtime sends deviceId and handles answered-elsewhere / record-updated', () => {
  const realtime = read('src/context/RealtimeContext.js');
  assert.match(realtime, /auth: \{ token, callConference: 1, \.\.\.\(localDeviceId \? \{ deviceId: localDeviceId \}/);
  assert.match(realtime, /emitWithAck\('call:invite'/);
  assert.match(realtime, /emitWithAck\('call:accept', \{ callId, deviceId:/);
  assert.match(realtime, /socket\.on\('call:answered-elsewhere'/);
  assert.match(realtime, /socket\.on\('call:record-updated'/);
  assert.match(realtime, /callHistoryVersion/);
  const identity = read('src/services/deviceIdentityService.js');
  assert.match(identity, /AsyncStorage\.getItem\(DEVICE_ID_KEY\)/);
  assert.match(identity, /AsyncStorage\.setItem\(DEVICE_ID_KEY/);
});

test('call history duration is read defensively and refreshed on record updates', () => {
  assert.equal(callRecordDurationSeconds({ duration_seconds: 125 }), 125);
  assert.equal(callRecordDurationSeconds({ durationSeconds: 61 }), 61);
  assert.equal(callRecordDurationSeconds({
    started_at: '2026-12-17T12:00:00Z', ended_at: '2026-12-17T12:02:30Z',
  }), 150);
  const history = read('src/components/calls/HeadphoneSupportButton.js');
  assert.match(history, /callHistoryVersion/);
  assert.match(history, /record\.duration_seconds \?\? record\.durationSeconds/);
});
