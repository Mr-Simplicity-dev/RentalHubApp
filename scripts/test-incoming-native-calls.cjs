const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const clientRequire = createRequire(path.resolve(__dirname, '../../client/package.json'));
const { JSDOM } = clientRequire('jsdom');
const dom = new JSDOM('<html><body></body></html>');
global.window = dom.window;
global.document = dom.window.document;
global.IS_REACT_ACT_ENVIRONMENT = true;
const React = clientRequire('react');
const { createRoot } = clientRequire('react-dom/client');
const h = React.createElement;

async function fixture({ authenticated = true, receiverId = 2, authLoading = false, firstLookupFails = false, locked = false } = {}) {
  const AuthContext = React.createContext(null), events = new Map(), calls = [];
  const call = { callId: 'test-call', receiver: { id: receiverId }, status: 'ringing', expiresAt: new Date(Date.now() + 40000).toISOString() };
  let answer = JSON.stringify({ callId: call.callId, receiverId: '2', expiresAt: call.expiresAt }), appStateListener;
  let failedLookup = false;
  const native = {
    configure: (...args) => calls.push(['configure', ...args]), setForeground: active => calls.push(['foreground', active]),
    dismiss: id => calls.push(['dismiss', id]), consumeAnswer: async () => { const value = answer; answer = null; calls.push(['consume']); return value; },
  };
  if (locked) native.getLockedAnswer = async () => call.callId;
  const socket = { connected: false, on: (name, fn) => events.set(name, fn), off() {}, disconnect() {}, emit: (name, body, ack) => { calls.push(['emit', name, body]); ack?.({ success: true }); } };
  const mocks = {
    react: React, 'react-native': { AppState: { currentState: 'background', addEventListener: (_, fn) => { appStateListener = fn; return { remove() {} }; } }, NativeModules: { RentalHubIncomingCalls: native } },
    'expo-notifications': { addNotificationReceivedListener: () => ({ remove() {} }), addNotificationResponseReceivedListener: () => ({ remove() {} }), getPresentedNotificationsAsync: async () => [] },
    '../services/api': { __esModule: true, default: { get: async url => {
      if (firstLookupFails && !failedLookup && url.endsWith('/test-call')) { failedLookup = true; throw Error('temporary network failure'); }
      return { data: { data: call } };
    } }, API_ORIGIN: 'https://example.test' },
    'socket.io-client': { io: () => socket }, '../services/storageService': { storageService: { getToken: async () => 'test-token' } }, './AuthContext': { AuthContext },
  };
  const module = { exports: {} };
  const code = require('@babel/core').transformSync(fs.readFileSync(path.resolve(__dirname, '../src/context/RealtimeContext.js'), 'utf8'), { babelrc: false, configFile: false, presets: [['@babel/preset-react', { runtime: 'classic' }]], plugins: ['@babel/plugin-transform-modules-commonjs'] }).code;
  vm.runInNewContext(code, { module, exports: module.exports, require: name => mocks[name], Date, Map, Set, Promise, setTimeout, clearTimeout });
  const node = document.createElement('div'), root = createRoot(node);
  const render = (signedIn, loading) => root.render(h(AuthContext.Provider, { value: { isAuthenticated: signedIn, user: signedIn ? { id: 2 } : null, loading } }, h(module.exports.RealtimeProvider, null, 'App')));
  await React.act(async () => render(authenticated, authLoading));
  return {
    calls, connect: async () => React.act(async () => { socket.connected = true; events.get('connect')?.(); }),
    restore: async () => React.act(async () => render(true, false)),
    foreground: async active => React.act(async () => appStateListener(active ? 'active' : 'background')),
    event: async name => React.act(async () => events.get(name)?.(call)),
    close: async () => React.act(async () => root.unmount()),
  };
}

test('Answer from another app rechecks ownership, accepts once and stops the native ringtone', async () => {
  const f = await fixture();
  try {
    await f.connect(); await f.foreground(true); await f.foreground(true);
    const accepts = f.calls.filter(item => item[0] === 'emit' && item[1] === 'call:accept');
    assert.equal(accepts.length, 1); assert.equal(accepts[0][2].callId, 'test-call');
    assert.ok(f.calls.some(item => item[0] === 'dismiss' && item[1] === 'test-call'));
    await f.foreground(false); assert.ok(f.calls.some(item => item[0] === 'foreground' && item[1] === false));
  } finally { await f.close(); }
});
test('a notification cannot answer another user’s call or a logged-out session', async () => {
  for (const options of [{ receiverId: 9 }, { authenticated: false }]) {
    const f = await fixture(options);
    try { await f.connect(); await f.foreground(true); assert.equal(f.calls.some(item => item[0] === 'emit'), false); }
    finally { await f.close(); }
  }
});
test('cold-start session restoration preserves a pending native Answer until the account is known', async () => {
  const f = await fixture({ authenticated: false, authLoading: true });
  try {
    assert.equal(f.calls.some(item => item[0] === 'configure'), false);
    await f.restore(); await f.connect();
    assert.equal(f.calls.filter(item => item[0] === 'emit' && item[1] === 'call:accept').length, 1);
  } finally { await f.close(); }
});
test('a temporary network failure does not discard the Answer pressed on a locked phone', async () => {
  const f = await fixture({ firstLookupFails: true });
  try {
    await f.connect();
    assert.equal(f.calls.filter(item => item[0] === 'emit' && item[1] === 'call:accept').length, 0);
    await f.foreground(true);
    assert.equal(f.calls.filter(item => item[0] === 'emit' && item[1] === 'call:accept').length, 1);
  } finally { await f.close(); }
});
test('the locked phone retries accepting without an unlock or foreground transition', async () => {
  const f = await fixture({ firstLookupFails: true, locked: true });
  try {
    await f.connect();
    await React.act(async () => { await new Promise(resolve => setTimeout(resolve, 1200)); });
    assert.equal(f.calls.filter(item => item[0] === 'emit' && item[1] === 'call:accept').length, 1);
  } finally { await f.close(); }
});
test('accepted, rejected, missed and ended events dismiss the matching native alert', async () => {
  const f = await fixture();
  try { for (const event of ['call:accepted', 'call:rejected', 'call:missed', 'call:ended']) await f.event(event); assert.equal(f.calls.filter(item => item[0] === 'dismiss').length, 4); }
  finally { await f.close(); }
});
test('Android background delivery has private actions, bounded OS ringing and no ordinary-push replacement', () => {
  const native = fs.readFileSync(path.resolve(__dirname, '../android/app/src/main/java/com/rentalhubng/RentalHubIncomingCalls.kt'), 'utf8');
  for (const required of ['Notification.FLAG_INSISTENT', '.setTimeoutAfter(', 'FLAG_IMMUTABLE', 'setShowWhenLocked(true)', 'super.onMessageReceived(message)', 'notification-$action', 'if (presented) "presented" else if (decline) "decline" else "status"', 'requestMethod = if (decline || presented)', 'owns(c, data)', 'closed:', 'VISIBILITY_PRIVATE', '.setShowBadge(false)', '.setNumber(0)']) assert.ok(native.includes(required), required);
  assert.ok(!native.includes('setRingerMode')); assert.ok(!native.includes('setStreamVolume'));
  const service = native.slice(native.indexOf('override fun onMessageReceived'));
  const ownerGuard = service.indexOf('if (data.has("receiverId") && !IncomingCalls.owns(this, data)) return');
  assert.ok(ownerGuard > 0 && ownerGuard < service.indexOf('IncomingCalls.receive(this, data)'));
  assert.ok(ownerGuard < service.indexOf('super.onMessageReceived(message)'));
  const configure = native.slice(native.indexOf('fun configure('), native.indexOf('@Synchronized fun setForeground'));
  assert.ok(configure.includes('manager(c).cancelAll()'));
  assert.ok(configure.indexOf('manager(c).cancelAll()') < configure.indexOf('prefs(c).edit().clear()'));
});

test('native spoken alerts start a foreground voice service from deep sleep', () => {
  const native = fs.readFileSync(path.resolve(__dirname, '../android/app/src/main/java/com/rentalhubng/RentalHubIncomingCalls.kt'), 'utf8');
  assert.ok(native.includes('if (SpokenAlerts.handle(this, data)) return'));
  const service = fs.readFileSync(path.resolve(__dirname, '../android/app/src/main/java/com/rentalhubng/SpokenAlertService.kt'), 'utf8');
  for (const required of ['ContextCompat.startForegroundService', 'TextToSpeech', 'PARTIAL_WAKE_LOCK', 'FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK', 'spokenTextEn', 'isLanguageAvailable', 'QUEUE_FLUSH']) assert.ok(service.includes(required), required);
  const manifest = fs.readFileSync(path.resolve(__dirname, '../android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.match(manifest, /android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK"/);
  assert.match(manifest, /android:name="android.permission.WAKE_LOCK"/);
  assert.match(manifest, /android:name="\.SpokenAlertService" android:exported="false" android:foregroundServiceType="mediaPlayback"/);
});

test('Android 7 schedules a process-independent expiry without rejecting an expired invitation', () => {
  const native = fs.readFileSync(path.resolve(__dirname, '../android/app/src/main/java/com/rentalhubng/RentalHubIncomingCalls.kt'), 'utf8');
  assert.match(native, /if \(Build\.VERSION\.SDK_INT < 26\) \{\s+val alarm[\s\S]*?setExactAndAllowWhileIdle[\s\S]*?pending\(c, id, "expire", false\)/);
  const receiver = native.slice(native.indexOf('class IncomingCallDeclineReceiver'));
  assert.match(receiver, /if \(intent\.action == "expire"\) \{\s+IncomingCalls\.close[\s\S]*?return/);
  assert.ok(receiver.indexOf('intent.action == "expire"') < receiver.indexOf('goAsync()'));
});

test('recipient ownership is checked before Firebase can display a background notification', () => {
  const native = fs.readFileSync(path.resolve(__dirname, '../android/app/src/main/java/com/rentalhubng/RentalHubIncomingCalls.kt'), 'utf8');
  const dispatch = native.slice(native.indexOf('override fun handleIntent('), native.indexOf('override fun onMessageReceived('));
  assert.ok(dispatch.includes('intent.getStringExtra("body")'));
  const guard = dispatch.indexOf('if (data.has("receiverId") && !IncomingCalls.owns(this, data)) return');
  assert.ok(guard > 0 && guard < dispatch.indexOf('super.handleIntent(intent)'));
  const manifest = fs.readFileSync(path.resolve(__dirname, '../android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.match(manifest, /android:name="firebase_messaging_notification_delegation_enabled" android:value="false"/);
  assert.ok(native.includes('setNotificationDelegationEnabled(false)'));
  const application = fs.readFileSync(path.resolve(__dirname, '../android/app/src/main/java/com/rentalhubng/MainApplication.kt'), 'utf8');
  assert.ok(application.includes('IncomingCalls.prepareNotifications'));
});

test('unmounting the app clears the native foreground state so later calls can ring', async () => {
  const f = await fixture();
  await f.foreground(true);
  await f.close();
  assert.deepEqual(f.calls.filter(item => item[0] === 'foreground').at(-1), ['foreground', false]);
});

test('Android sleep and activity lifecycle decide foreground call presentation even if JavaScript is suspended',()=>{const native=fs.readFileSync(path.resolve(__dirname,'../android/app/src/main/java/com/rentalhubng/RentalHubIncomingCalls.kt'),'utf8');assert.ok(native.includes('active && activityResumed && power.isInteractive && !keyguard.isKeyguardLocked'));assert.ok(native.includes('if (foreground(c)) manager(c).cancel'));const activity=fs.readFileSync(path.resolve(__dirname,'../android/app/src/main/java/com/rentalhubng/MainActivity.kt'),'utf8');const pause=activity.slice(activity.indexOf('override fun onPause()'));assert.ok(pause.indexOf('IncomingCalls.setActivityResumed(this, false)')<pause.indexOf('super.onPause()'));assert.ok(activity.includes('IncomingCalls.setActivityResumed(this, true)'));});

test('locked answer keeps keyguard intact and exposes only the restricted call view', () => {
  const native = fs.readFileSync(path.resolve(__dirname, '../android/app/src/main/java/com/rentalhubng/RentalHubIncomingCalls.kt'), 'utf8');
  const app = fs.readFileSync(path.resolve(__dirname, '../src/App.js'), 'utf8');
  assert.ok(!native.includes('requestDismissKeyguard'));
  assert.match(native, /if \(keyguard\.isKeyguardLocked\) lockedAnswerId = id/);
  assert.match(native, /activity\.setCallAboveLock\(false\)\s+IncomingCalls\.clearLockedAnswer\(id\)/);
  assert.match(app, /laidOutLockedId !== lockedCallId/);
  const lockedBranch = app.slice(app.indexOf('{lockedCallId ? ('), app.indexOf(') : !ready ? ('));
  assert.doesNotMatch(lockedBranch, /AppNavigator|MfaCodeModal|NinCaptureModal/);
  assert.match(app, /<NativeCallOverlay key="active-call-overlay" lockedOnly=\{Boolean\(lockedCallId\)\}/);
  const activity = fs.readFileSync(path.resolve(__dirname, '../android/app/src/main/java/com/rentalhubng/MainActivity.kt'), 'utf8');
  assert.ok(activity.indexOf('addView(cover') < activity.indexOf('setCallAboveLock(true)'));
  assert.match(activity, /override fun onNewIntent[\s\S]*?protectLockedCall\(\)/);
  assert.match(activity, /IncomingCalls\.restoreLockedAnswer\(this\)/);
  assert.match(native, /fun restoreLockedAnswer[\s\S]*?keyguard\.isKeyguardLocked[\s\S]*?valid\(c, data\)/);
  assert.match(native, /activity\.setCallAboveLock\(true\)\s+activity\.removeLockedCallCover\(\)/);
});

test('full-screen incoming call shows caller identity while notification preview stays private', () => {
  const native = fs.readFileSync(path.resolve(__dirname, '../android/app/src/main/java/com/rentalhubng/RentalHubIncomingCalls.kt'), 'utf8');
  const screen = native.slice(native.indexOf('class IncomingCallActivity'), native.indexOf('class RentalHubIncomingCallsModule'));
  assert.match(screen, /text = data\.optString\("callerName", "Amana RentalHub caller"\)/);
  assert.match(screen, /val callerDetail = data\.optString\("callerDetail"\)/);
  assert.doesNotMatch(screen, /passport_photo_url|callerEmail|callerPhone/);
  assert.match(native, /setVisibility\(NotificationCompat\.VISIBILITY_PRIVATE\)/);
});
