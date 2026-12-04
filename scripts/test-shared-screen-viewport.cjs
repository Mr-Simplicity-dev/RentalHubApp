const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { fitSharedScreen, boundSharedScreen, touchGeometry, updateSharedScreenGesture } = require('../src/utils/sharedScreenViewport.cjs');

const desktop = { width: 1920, height: 1080 };
const portrait = { width: 360, height: 530 };
const landscape = { width: 800, height: 335 };
const startView = { zoom: 1, x: 0, y: 0 };

test('a wide desktop or tall shared phone fits without clipping at both phone orientations', () => {
  for (const viewport of [portrait, landscape, { width: 280, height: 325 }]) {
    for (const source of [desktop, { width: 1080, height: 2400 }]) {
      const fit = fitSharedScreen(viewport, source);
      assert.ok(fit.width <= viewport.width + 0.001 && fit.height <= viewport.height + 0.001);
      assert.ok(Math.abs(fit.width / fit.height - source.width / source.height) < 0.00001);
      assert.deepEqual(boundSharedScreen(startView, fit, viewport), startView);
    }
  }
});

test('two fingers moving apart magnify and moving together restores the entire screen', () => {
  const fitted = fitSharedScreen(portrait, desktop);
  const midpoint = { x: 180, y: 265, count: 2 };
  const start = { touch: { ...midpoint, distance: 100 }, view: startView };
  assert.deepEqual(updateSharedScreenGesture(start, { ...midpoint, distance: 250 }, fitted, portrait), { zoom: 2.5, x: 0, y: 0 });
  const zoomed = { touch: { ...midpoint, distance: 250 }, view: { zoom: 2.5, x: 40, y: 20 } };
  assert.deepEqual(updateSharedScreenGesture(zoomed, { ...midpoint, distance: 100 }, fitted, portrait), startView);
});

test('dragging at high zoom is bounded to the actual shared picture and zoom limits', () => {
  const fitted = fitSharedScreen(portrait, desktop);
  const zoomed = { touch: { x: 180, y: 265, count: 1 }, view: { zoom: 5, x: 0, y: 0 } };
  const moved = updateSharedScreenGesture(zoomed, { x: 5000, y: -5000, count: 1 }, fitted, portrait);
  assert.equal(moved.zoom, 5);
  assert.equal(moved.x, (fitted.width * 5 - portrait.width) / 2);
  assert.equal(moved.y, -(fitted.height * 5 - portrait.height) / 2);
  assert.equal(boundSharedScreen({ zoom: 100, x: 0, y: 0 }, fitted, portrait).zoom, 5);
  assert.equal(boundSharedScreen({ zoom: 0, x: 0, y: 0 }, fitted, portrait).zoom, 1);
});

test('touch positions identify the center and distance between two fingers', () => {
  assert.deepEqual(touchGeometry([{ locationX: 10, locationY: 20 }, { locationX: 110, locationY: 20 }]), { x: 60, y: 20, distance: 100, count: 2 });
  assert.deepEqual(touchGeometry([{ locationX: 25, locationY: 60 }]), { x: 25, y: 60, distance: 0, count: 1 });
});

test('shared screen uses a separate fit viewer; normal call controls and portrait lock remain', () => {
  const root = path.resolve(__dirname, '..');
  const overlay = fs.readFileSync(path.join(root, 'src/components/calls/NativeCallOverlay.js'), 'utf8');
  const viewer = fs.readFileSync(path.join(root, 'src/components/calls/SharedScreenViewer.js'), 'utf8');
  assert.match(overlay, /remoteMediaMode === 'screen' && !lockedOnly && !minimized/);
  assert.match(overlay, /<SharedScreenViewer RTCView=\{RTCView\} streamURL=\{remoteUrl\}/);
  assert.match(overlay, /viewingSharedScreen && styles.sharedFooter/);
  assert.match(overlay, /setSharedScreenOrientation\(false\)/);
  assert.match(viewer, /objectFit="contain"/);
  assert.match(viewer, /onDimensionsChange/);
  assert.match(viewer, /PanResponder\.create/);
  assert.match(viewer, /storageService\.getItem\(GUIDE_KEY\)/);
  assert.match(viewer, /storageService\.setItem\(GUIDE_KEY, '1'\)/);
  assert.match(viewer, /Date\.now\(\) - lastTap\.current < 320/);
  assert.match(overlay, /sharedLandscape && styles.sharedLandscapeBody/);
  const android = fs.readFileSync(path.join(root, 'android/app/src/main/java/com/rentalhubng/RentalHubAudioRoutePackage.kt'), 'utf8');
  const ios = fs.readFileSync(path.join(root, 'ios/RentalHubMobile/AppDelegate.mm'), 'utf8');
  const plist = fs.readFileSync(path.join(root, 'ios/RentalHubMobile/Info.plist'), 'utf8');
  assert.match(android, /if \(enabled\) ActivityInfo.SCREEN_ORIENTATION_SENSOR else ActivityInfo.SCREEN_ORIENTATION_PORTRAIT/);
  assert.match(ios, /sharedScreenOrientationEnabled[\s\S]*?UIInterfaceOrientationMaskLandscape[\s\S]*?: UIInterfaceOrientationMaskPortrait/);
  assert.match(plist, /UIInterfaceOrientationLandscapeLeft/);
  assert.match(plist, /UIInterfaceOrientationLandscapeRight/);
});

test('viewer shows and remembers the guide, accepts real gesture events and resets on double tap', async () => {
  const React = require('react');
  const { createRoot } = require('react-dom/client');
  const { createRequire } = require('node:module');
  const { JSDOM } = createRequire(path.resolve(__dirname, '../../client/package.json'))('jsdom');
  const dom = new JSDOM('<html><body></body></html>');
  global.window = dom.window; global.document = dom.window.document; global.IS_REACT_ACT_ENVIRONMENT = true;
  const h = React.createElement;
  let handlers, saved = null;
  const View = ({ children, onLayout }) => {
    React.useEffect(() => { onLayout?.({ nativeEvent: { layout: portrait } }); }, []);
    return h('div', null, children);
  };
  const RTCView = ({ objectFit, onDimensionsChange }) => {
    React.useEffect(() => { onDimensionsChange({ nativeEvent: desktop }); }, []);
    return h('div', { 'data-fit': objectFit });
  };
  const native = {
    View,
    StyleSheet: { create: value => value, absoluteFillObject: {} },
    PanResponder: { create: value => { handlers = value; return { panHandlers: {} }; } },
    TouchableOpacity: ({ children, onPress, accessibilityLabel, disabled }) => h('button', { onClick: onPress, 'aria-label': accessibilityLabel, disabled }, children),
  };
  const mocks = {
    react: React, 'react-native': native, 'react-native-vector-icons/Ionicons': () => null,
    '../common/AppText': ({ children }) => h('span', null, children),
    '../../i18n/interfaceRuntime.cjs': { translateUi: value => value },
    '../../services/storageService': { storageService: { getItem: async () => saved, setItem: async (_, value) => { saved = value; } } },
    '../../utils/sharedScreenViewport.cjs': require('../src/utils/sharedScreenViewport.cjs'),
  };
  const filename = path.resolve(__dirname, '../src/components/calls/SharedScreenViewer.js');
  const code = require('@babel/core').transformSync(fs.readFileSync(filename, 'utf8'), {
    filename, configFile: false, babelrc: false, plugins: ['@babel/plugin-transform-react-jsx', '@babel/plugin-transform-modules-commonjs'],
  }).code;
  const module = { exports: {} };
  require('node:vm').runInNewContext(code, { module, exports: module.exports, require: key => mocks[key], Date, console });
  const Viewer = module.exports.default;
  const host = document.createElement('div'), root = createRoot(host);
  const event = (distance = 0) => ({ nativeEvent: { touches: distance ? [{ locationX: 180 - distance/2, locationY: 265 }, { locationX: 180 + distance/2, locationY: 265 }] : [{ locationX: 180, locationY: 265 }] } });
  try {
    await React.act(async () => root.render(h(Viewer, { RTCView, streamURL: 'screen' })));
    assert.match(host.textContent, /Spread two fingers/);
    assert.equal(host.querySelector('[data-fit]').dataset.fit, 'contain');
    await React.act(async () => [...host.querySelectorAll('button')].find(button => button.textContent === 'Got it').click());
    assert.equal(saved, '1');
    assert.doesNotMatch(host.textContent, /Spread two fingers/);
    await React.act(async () => {
      handlers.onPanResponderGrant(event(100)); handlers.onPanResponderMove(event(240)); handlers.onPanResponderRelease();
    });
    assert.match(host.textContent, /240%/);
    await React.act(async () => {
      for (let i = 0; i < 2; i++) { handlers.onPanResponderGrant(event()); handlers.onPanResponderRelease(); }
    });
    assert.match(host.textContent, /100%/);
    await React.act(async () => root.render(h(Viewer, { RTCView, streamURL: 'screen', key: 'next' })));
    assert.doesNotMatch(host.textContent, /Spread two fingers/);
    await React.act(async () => host.querySelector('[aria-label="Screen sharing help"]').click());
    assert.match(host.textContent, /Spread two fingers/);
  } finally { await React.act(async () => root.unmount()); dom.window.close(); }
});
