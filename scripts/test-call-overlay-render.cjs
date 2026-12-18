const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { transformSync } = require('@babel/core');

function loadOverlay(os, routes = { added: 0, removed: 0 }, activeCall = null) {
  const cache = new Map();
  const noop = () => {};
  const native = {
    Platform: { OS: os, select: values => values[os] ?? values.default },
    NativeModules: { RentalHubAudioRoute: {} },
    NativeEventEmitter: class { addListener() { routes.added++; let removed = false; return { remove() { if (!removed) { removed = true; routes.removed++; } } }; } },
    AppState: { currentState: 'active', addEventListener: () => ({ remove: noop }) },
    PanResponder: { create: config => { routes.pipResponder = config; return { panHandlers: {} }; } },
    StyleSheet: { create: value => value, absoluteFillObject: {} },
    useWindowDimensions: () => ({ width: 390, height: 844 }),
    ActivityIndicator: 'span', ScrollView: ({ children }) => React.createElement('div', null, children), Modal: ({ children }) => React.createElement('div', null, children), TouchableOpacity: ({ onPress, accessibilityLabel, children, disabled }) => React.createElement('button', { onClick: onPress, 'aria-label': accessibilityLabel, disabled }, children), View: ({ children }) => React.createElement('div', null, children),
  };
  const auth = React.createContext({ user: { id: 123 } });
  function load(relative) {
    const filename = path.resolve(__dirname, '..', relative);
    if (cache.has(filename)) return cache.get(filename).exports;
    const module = { exports: {} };
    cache.set(filename, module);
    const code = transformSync(fs.readFileSync(filename, 'utf8'), {
      filename, configFile: false, babelrc: false,
      plugins: [['@babel/plugin-transform-react-jsx', { runtime: 'classic' }], '@babel/plugin-transform-modules-commonjs'],
    }).code;
    const get = name => {
      if (name === 'react') return React;
      if (name === 'react-native') return native;
      if (name === 'react-native-safe-area-context') return { useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) };
      if (name === 'react-native-webrtc') return {
        RTCView: ({ streamURL, mirror }) => React.createElement('span', null, `rtc:${streamURL}:${mirror ? 'mirror' : 'plain'}`),
        RTCPeerConnection: class {}, MediaStream: class {},
      };
      if (name === 'react-native-vector-icons/Ionicons') return () => null;
      if (name === 'react-native-toast-message') return { show: noop };
      if (name.endsWith('/hooks/useCallSounds')) return load('src/hooks/useCallSounds.js');
      if (name.endsWith('/utils/callSoundSession.cjs')) return require('../src/utils/callSoundSession.cjs');
      if (name.endsWith('/services/callSoundService')) return { loadCallSounds: async () => ({}), playCallSound: async () => ({ stop: noop }) };
      if (name.endsWith('/context/AuthContext')) return { AuthContext: auth };
      if (name.endsWith('/context/RealtimeContext')) return { useRealtime: () => ({
        activeCall: routes.getActiveCall ? routes.getActiveCall() : activeCall, subscribe: () => noop,
      }) };
      if (name.endsWith('/services/nativeCallMediaService')) return { createNativeCallMedia: ({ onState }) => ({
        start: async () => {
          routes.starts = (routes.starts || 0) + 1;
          if (routes.mediaState) onState(routes.mediaState);
          if (routes.sharing) onState({ status: 'connected', microphoneEnabled: true, cameraEnabled: false, videoEnabled: true, screenSharing: true, screenSharePending: false, audioRouteAvailable: [], audioRoute: 'speaker' });
        },
        stop: async () => { routes.stops = (routes.stops || 0) + 1; },
      }) };
      if (name.endsWith('/services/nativeAudioRouteService')) return load('src/services/nativeAudioRouteService.js');
      if (name.endsWith('/services/voiceMonitorService')) return { voiceMonitorService: { myCallRoomHistory: async () => ({ data: [] }) } };
      if (name.endsWith('/common/UserAvatar')) return ({ user }) => React.createElement('span', null, `avatar:${user?.full_name || ''}`);
      if (name.endsWith('/brand/BrandLogoMark')) return () => React.createElement('span', null, 'Amana logo');
      if (name === './SharedScreenViewer') return () => React.createElement('span', null, 'Shared screen viewer');
      if (name === './CallParticipantPicker') return () => React.createElement('span', null, 'Call participant picker');
      if (name.endsWith('/utils/callConferencePeers.cjs')) return require('../src/utils/callConferencePeers.cjs');
      if (name.endsWith('/utils/callDeviceOwnership.cjs')) return require('../src/utils/callDeviceOwnership.cjs');
      if (name.endsWith('/utils/callVideoLayout.cjs')) return require('../src/utils/callVideoLayout.cjs');
      if (name.endsWith('/i18n/interfaceRuntime.cjs')) return { translateUi: (value, vars) => vars ? Object.entries(vars).reduce((text, [key, val]) => text.replace(`{${key}}`, val), value) : value };
      if (name.endsWith('/i18n/useInterfaceLanguage')) return noop;
      if (name.endsWith('/theme')) return load('src/theme/index.js');
      if (name.endsWith('/common/AppTextInput')) return () => null;
      if (name.endsWith('/common/AppText')) return ({ children }) => React.createElement('span', null, children);
      throw Error('Unexpected overlay dependency: ' + name);
    };
    vm.runInNewContext(code, { module, exports: module.exports, require: get, console, setTimeout, clearTimeout, setInterval, clearInterval }, { filename });
    return module.exports;
  }
  return load('src/components/calls/NativeCallOverlay.js').default;
}

for (const os of ['android', 'ios']) {
  test(`signed-in ${os} app renders the idle call screen with the real ringtone-hook exports`, () => {
    const Overlay = loadOverlay(os);
    assert.equal(renderToStaticMarkup(React.createElement(Overlay)), '');
  });
}

test('the real call overlay mounts and releases its audio-route subscription with the current native event API', async () => {
  const { createRequire } = require('module');
  const clientRequire = createRequire(path.resolve(__dirname, '../../client/package.json'));
  const { JSDOM } = clientRequire('jsdom');
  const dom = new JSDOM('<html><body></body></html>');
  global.window = dom.window; global.document = dom.window.document; global.IS_REACT_ACT_ENVIRONMENT = true;
  const { createRoot } = require('react-dom/client');
  const routes = { added: 0, removed: 0 }, Overlay = loadOverlay('android', routes);
  const root = createRoot(document.createElement('div'));
  try { await React.act(async () => root.render(React.createElement(Overlay))); assert.equal(routes.added, 1); }
  finally { await React.act(async () => root.unmount()); dom.window.close(); }
  assert.equal(routes.removed, 1);
});

test('incoming call overlay shows the caller department, role, ID and Amana brand', () => {
  const Overlay = loadOverlay('android', undefined, {
    callId: 'identity-call',
    callType: 'audio',
    direction: 'incoming',
    status: 'ringing',
    caller: {
      id: 41,
      full_name: 'Ada Lawyer',
      call_display_name: 'Ada Lawyer',
      call_display_detail: 'National Super Lawyer · Legal Department · ID 41',
      call_display_kind: 'brand',
    },
  });
  const html = renderToStaticMarkup(React.createElement(Overlay));
  assert.match(html, /Amana logo/);
  assert.match(html, /Ada Lawyer/);
  assert.match(html, /National Super Lawyer · Legal Department · ID 41/);
});

test('incoming call overlay uses the caller profile avatar when the call is not department-branded', () => {
  const Overlay = loadOverlay('android', undefined, {
    callId: 'person-call',
    callType: 'audio',
    direction: 'incoming',
    status: 'ringing',
    caller: {
      id: 51,
      full_name: 'John Tenant',
      call_display_name: 'John Tenant',
      call_display_detail: 'Tenant',
      call_display_kind: 'person',
    },
  });
  const html = renderToStaticMarkup(React.createElement(Overlay));
  assert.match(html, /avatar:John Tenant/);
  assert.match(html, /John Tenant/);
  assert.doesNotMatch(html, /Return to app/);
});

test('outgoing call overlay labels the person placing the call correctly', () => {
  const Overlay = loadOverlay('android', undefined, {
    callId: 'outgoing-call',
    callType: 'audio',
    direction: 'outgoing',
    status: 'ringing',
    receiver: {
      id: 52,
      full_name: 'John Tenant',
      call_display_name: 'John Tenant',
      call_display_detail: 'Tenant',
      call_display_kind: 'person',
    },
  });
  const html = renderToStaticMarkup(React.createElement(Overlay));
  assert.match(html, /OUTGOING CALL/);
  assert.doesNotMatch(html, /INCOMING CALL/);
});

for (const os of ['android', 'ios']) test(`${os} can minimize an outgoing call and return before or after it is answered`, async () => {
  const { createRequire } = require('module');
  const { JSDOM } = createRequire(path.resolve(__dirname, '../../client/package.json'))('jsdom');
  const dom = new JSDOM('<html><body></body></html>');
  global.window = dom.window; global.document = dom.window.document; global.IS_REACT_ACT_ENVIRONMENT = true;
  const { createRoot } = require('react-dom/client');
  let call = { callId: 'outgoing', status: 'ringing', direction: 'outgoing', callType: 'audio',
    receiverAlerted: true, receiver: { id: 52, full_name: 'Tenant' } };
  const routes = { added: 0, removed: 0, getActiveCall: () => call };
  const Overlay = loadOverlay(os, routes);
  const host = document.createElement('div'), root = createRoot(host);
  const render = () => React.act(async () => root.render(React.createElement(Overlay)));
  const press = label => React.act(async () => host.querySelector(`[aria-label="${label}"]`).click());
  try {
    await render();
    await press('Return to app');
    assert.match(host.textContent, /Ringing… · Return to call/);
    assert.equal(routes.starts || 0, 0);
    await press('Return to call');
    assert.match(host.textContent, /OUTGOING CALL/);
    await press('Return to app');

    call = { ...call, status: 'accepted' };
    await render();
    assert.ok(host.querySelector('[aria-label="Return to call"]'));
    assert.equal(routes.starts, 1);
    assert.equal(routes.stops || 0, 0);
    await press('Return to call');
    assert.ok(host.querySelector('[aria-label="Return to app"]'));
    assert.equal(routes.starts, 1);
    assert.equal(routes.stops || 0, 0);
  } finally { await React.act(async () => root.unmount()); dom.window.close(); }
});

for (const mode of ['audio', 'video', 'screen']) test(`an accepted ${mode} call can be minimized and restored without stopping or recreating its media`, async () => {
  const { createRequire } = require('module');
  const clientRequire = createRequire(path.resolve(__dirname, '../../client/package.json'));
  const { JSDOM } = clientRequire('jsdom');
  const dom = new JSDOM('<html><body></body></html>');
  global.window = dom.window; global.document = dom.window.document; global.IS_REACT_ACT_ENVIRONMENT = true;
  const { createRoot } = require('react-dom/client');
  const routes = { added: 0, removed: 0, sharing: mode === 'screen' };
  const Overlay = loadOverlay('android', routes, { callId: 'live', status: 'accepted', direction: 'incoming', callType: mode === 'video' ? 'video' : 'audio', caller: { full_name: 'Tenant' } });
  const host = document.createElement('div'), root = createRoot(host);
  try {
    await React.act(async () => root.render(React.createElement(Overlay)));
    await React.act(async () => host.querySelector('[aria-label="Return to app"]').click());
    assert.ok(host.querySelector('[aria-label="Return to call"]'));
    if (mode === 'screen') assert.match(host.textContent, /Sharing screen · Return to call/);
    assert.equal(routes.starts, 1);
    assert.equal(routes.stops || 0, 0);
    await React.act(async () => host.querySelector('[aria-label="Return to call"]').click());
    assert.ok(host.querySelector('[aria-label="Return to app"]'));
    assert.equal(routes.starts, 1);
    assert.equal(routes.stops || 0, 0);
  } finally { await React.act(async () => root.unmount()); dom.window.close(); }
});

test('unlocking during an accepted call changes the view without reconnecting media', async () => {
  const { createRequire } = require('module');
  const { JSDOM } = createRequire(path.resolve(__dirname, '../../client/package.json'))('jsdom');
  const dom = new JSDOM('<html><body></body></html>');
  global.window = dom.window; global.document = dom.window.document; global.IS_REACT_ACT_ENVIRONMENT = true;
  const { createRoot } = require('react-dom/client');
  const routes = { added: 0, removed: 0 };
  const Overlay = loadOverlay('android', routes, { callId: 'locked', status: 'accepted', direction: 'incoming', callType: 'audio', caller: { full_name: 'Tenant' } });
  const host = document.createElement('div'), root = createRoot(host);
  try {
    await React.act(async () => root.render(React.createElement(Overlay, { lockedOnly: true })));
    assert.equal(host.querySelector('[aria-label="Return to app"]'), null);
    await React.act(async () => root.render(React.createElement(Overlay, { lockedOnly: false })));
    assert.ok(host.querySelector('[aria-label="Return to app"]'));
    assert.equal(routes.starts, 1);
    assert.equal(routes.stops || 0, 0);
  } finally { await React.act(async () => root.unmount()); dom.window.close(); }
});

test('group video shows a tile per person and tapping a tile pins and unpins it', async () => {
  const { createRequire } = require('module');
  const { JSDOM } = createRequire(path.resolve(__dirname, '../../client/package.json'))('jsdom');
  const dom = new JSDOM('<html><body></body></html>');
  global.window = dom.window; global.document = dom.window.document; global.IS_REACT_ACT_ENVIRONMENT = true;
  const { createRoot } = require('react-dom/client');
  const routes = { added: 0, removed: 0 };
  const Overlay = loadOverlay('android', routes, {
    callId: 'group', status: 'accepted', direction: 'outgoing', callType: 'video',
    caller: { id: 123, full_name: 'Me' }, receiver: { id: 2, full_name: 'Ada' },
    participants: [{ id: 123, name: 'Me' }, { id: 2, name: 'Ada' }, { id: 3, name: 'Bola' }],
  });
  const host = document.createElement('div'), root = createRoot(host);
  try {
    await React.act(async () => root.render(React.createElement(Overlay)));
    assert.match(host.textContent, /Ada/);
    assert.match(host.textContent, /Bola/);
    const pin = host.querySelector('[aria-label="Pin Ada"]');
    assert.ok(pin, 'pin button for Ada');
    await React.act(async () => pin.click());
    assert.ok(host.querySelector('[aria-label="Unpin Ada"]'), 'pinned tile can be unpinned');
  } finally { await React.act(async () => root.unmount()); dom.window.close(); }
});

test('picture-in-picture tap swaps and drag snaps instead of swapping', async () => {
  const { createRequire } = require('module');
  const { JSDOM } = createRequire(path.resolve(__dirname, '../../client/package.json'))('jsdom');
  const dom = new JSDOM('<html><body></body></html>');
  global.window = dom.window; global.document = dom.window.document; global.IS_REACT_ACT_ENVIRONMENT = true;
  const { createRoot } = require('react-dom/client');
  const track = { readyState: 'live', enabled: true };
  const stream = url => ({ toURL: () => url, getVideoTracks: () => [track], getTracks: () => [track] });
  const routes = { added: 0, removed: 0, mediaState: {
    status: 'connected', microphoneEnabled: true, cameraEnabled: true, videoEnabled: true,
    screenSharing: false, screenSharePending: false, onHold: false,
    audioRouteAvailable: [], audioRoute: 'speaker',
    localVideoStream: stream('local'), remoteStream: stream('remote'),
  } };
  const Overlay = loadOverlay('android', routes, {
    callId: 'swap', status: 'accepted', direction: 'outgoing', callType: 'video',
    caller: { id: 123, full_name: 'Me' }, receiver: { id: 2, full_name: 'Ada' },
    participants: [{ id: 123, name: 'Me' }, { id: 2, name: 'Ada' }],
  });
  const host = document.createElement('div'), root = createRoot(host);
  try {
    await React.act(async () => root.render(React.createElement(Overlay)));
    assert.ok(routes.pipResponder, 'PiP pan responder registered');
    assert.ok(host.textContent.indexOf('rtc:remote:plain') < host.textContent.indexOf('rtc:local:mirror'),
      host.textContent);
    await React.act(async () => {
      routes.pipResponder.onPanResponderGrant();
      routes.pipResponder.onPanResponderRelease(null, { dx: 2, dy: 2 });
    });
    // After the tap the local video is on the main stage (mirrored) and
    // the remote video is in the PiP.
    assert.ok(host.textContent.indexOf('rtc:local:mirror') < host.textContent.indexOf('rtc:remote:plain'),
      host.textContent);
    await React.act(async () => {
      routes.pipResponder.onPanResponderGrant();
      routes.pipResponder.onPanResponderMove(null, { dx: -200, dy: 300 });
      routes.pipResponder.onPanResponderRelease(null, { dx: -200, dy: 300 });
    });
    assert.ok(host.querySelector('[aria-label="Return to app"]'), 'call still live after drag');
  } finally { await React.act(async () => root.unmount()); dom.window.close(); }
});
