const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { test } = require('node:test');
const vm = require('node:vm');
const { transformSync } = require('@babel/core');

const rootPath = path.resolve(__dirname, '..');
const clientRequire = createRequire(path.resolve(rootPath, '../client/package.json'));
const React = require('react');
const { createRoot } = require('react-dom/client');
const { JSDOM } = clientRequire('jsdom');
const code = transformSync(fs.readFileSync(path.join(rootPath, 'src/screens/home/exploreMotion.js'), 'utf8'), {
  configFile: false,
  babelrc: false,
  plugins: ['@babel/plugin-transform-modules-commonjs'],
}).code;

function fixture(platform) {
  const animations = [];
  let handleSystemMotion;
  let resolvePreference;
  let removeCount = 0;
  let handleAppMotion;
  const preference = new Promise((resolve) => { resolvePreference = resolve; });
  const native = {
    AccessibilityInfo: {
      isReduceMotionEnabled: () => preference,
      addEventListener(name, listener) {
        assert.equal(name, 'reduceMotionChanged');
        handleSystemMotion = listener;
        return { remove() { removeCount += 1; } };
      },
    },
    Animated: {
      Value: class {
        constructor(value) { this.value = value; }
        setValue(value) { this.value = value; }
      },
      timing(progress, options) {
        const record = { progress, options, stopped: false };
        return {
          start: () => animations.push(record),
          stop: () => { record.stopped = true; },
        };
      },
    },
    Easing: { out: (easing) => easing, cubic: (value) => value },
    Platform: { OS: platform },
  };
  const module = { exports: {} };
  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    require(name) {
      if (name === 'react') return React;
      if (name === 'react-native') return native;
      if (name.endsWith('appSettingsService')) {
        return { subscribeAppSettings: (listener) => {
          handleAppMotion = listener;
          return () => { handleAppMotion = null; };
        } };
      }
      throw new Error(`Unexpected dependency ${name}`);
    },
  });
  const motion = module.exports;
  const Demo = ({ visible }) => {
    const enabled = motion.useExploreMotionEnabled();
    motion.useExploreEntrance(enabled, visible, 360, 60);
    return null;
  };

  return {
    animations,
    motion,
    resolvePreference,
    get removeCount() { return removeCount; },
    updateSystemMotion: (value) => handleSystemMotion(value),
    updateAppMotion: (reduceMotion) => handleAppMotion({ reduceMotion }),
    render: (root, visible) => React.act(async () => root.render(React.createElement(Demo, { visible }))),
  };
}

for (const platform of ['android', 'ios']) {
  test(`${platform} waits for the motion preference and visibility, then animates once without blocking touch`, async () => {
    const dom = new JSDOM('<body></body>');
    global.window = dom.window;
    global.document = dom.window.document;
    global.IS_REACT_ACT_ENVIRONMENT = true;
    const root = createRoot(document.createElement('div'));
    const preview = fixture(platform);
    try {
      await preview.render(root, false);
      assert.equal(preview.animations.length, 0);
      await React.act(async () => preview.resolvePreference(false));
      assert.equal(preview.animations.length, 0);
      await preview.render(root, true);
      assert.equal(preview.animations.length, 0, 'wait for the saved in-app preference');
      await React.act(async () => preview.updateAppMotion(true));
      assert.equal(preview.animations.length, 0, 'the app preference disables motion');
      await React.act(async () => preview.updateAppMotion(false));
      assert.equal(preview.animations.length, 1);
      const [entrance] = preview.animations;
      assert.equal(entrance.options.useNativeDriver, true);
      assert.equal(entrance.options.isInteraction, false);
      assert.equal(entrance.options.delay, 60);
      await React.act(async () => preview.updateSystemMotion(true));
      assert.equal(entrance.stopped, true);
      assert.equal(entrance.progress.value, 1, 'reducing motion leaves the card in its final visible state');
      await React.act(async () => preview.updateSystemMotion(false));
      await preview.render(root, false);
      await preview.render(root, true);
      assert.equal(preview.animations.length, 1);
    } finally {
      await React.act(async () => root.unmount());
      dom.window.close();
    }
    assert.equal(preview.removeCount, 1);
  });
}

test('featured cards start only once their row enters the scroll viewport', () => {
  const { isExploreRowVisible } = fixture('android').motion;
  const row = { y: 640, height: 325 };
  assert.equal(isExploreRowVisible(null, 100, 600), false);
  assert.equal(isExploreRowVisible(row, 0, 670), false);
  assert.equal(isExploreRowVisible(row, 42, 660), true);
  assert.equal(isExploreRowVisible(row, 980, 660), false);
});
