const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const vm = require('node:vm');
const React = require('react');
const { createRoot } = require('react-dom/client');
const { transformSync } = require('@babel/core');
const { JSDOM } = createRequire(path.resolve(__dirname, '../../client/package.json'))('jsdom');
const copy = require('../src/i18n/recruitmentCopy.cjs').en;

function loadCareers(settings) {
  const file = path.resolve(__dirname, '../src/screens/shared/CareersScreen.js');
  const { code } = transformSync(fs.readFileSync(file, 'utf8'), {
    filename: file, configFile: false, babelrc: false,
    plugins: ['@babel/plugin-transform-react-jsx', '@babel/plugin-transform-modules-commonjs'],
  });
  const volunteer = { id: 31, title: 'Community Volunteer', opportunity_type: 'volunteer' };
  const result = data => Promise.resolve({ data: { data } });
  const service = {
    getStatus: () => result(settings), getActiveCycles: () => result([]),
    getActiveRoles: () => result([volunteer]), getStates: () => result([]),
    createApplication: () => assert.fail('Selecting a role must not submit anything'),
  };
  const box = ({ children }) => React.createElement('div', null, children);
  const native = {
    ActivityIndicator: box, ScrollView: box, View: box, StatusBar: () => null,
    StyleSheet: { create: value => value },
    useWindowDimensions: () => ({ width: 320, height: 700, fontScale: 1.25 }),
    TouchableOpacity: ({ onPress, children, disabled }) => React.createElement('button', { onClick: onPress, disabled }, children),
  };
  const mocked = {
    react: React, 'react-native': native, 'react-native-safe-area-context': { SafeAreaView: box },
    '../../i18n/interfaceRuntime.cjs': { translateUi: value => value },
    '../../i18n/recruitmentCopy.cjs': { en: copy },
    '../../context/LanguageContext': { useLanguage: () => ({ language: 'en' }) },
    '../../components/tour/TourTarget': { useTourTarget: () => ({}) },
    '../../utils/http': { getErrorMessage: (_, fallback) => fallback },
    '../../services/recruitmentService': service,
    '../../data/languagePolicy.cjs': { requiresLanguages: () => false },
    '../../components/common/AppText': ({ children }) => React.createElement('span', null, children),
    '../../components/common/AppTextInput': ({ placeholder }) => React.createElement('input', { placeholder }),
    '../../components/common/PremiumLayout': { PremiumHero: ({ title }) => React.createElement('h1', null, title) },
    '../../theme': { colors: {}, radius: {}, shadows: {}, typography: {}, typeScale: {} },
  };
  const module = { exports: {} };
  vm.runInNewContext(code, { module, exports: module.exports, require: name => mocked[name] ?? (() => null) }, { filename: file });
  return module.exports.default;
}

async function withCareers(settings, params, check) {
  const dom = new JSDOM('<html><body><div id="app"></div></body></html>');
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const app = document.getElementById('app');
  const root = createRoot(app);
  try {
    await React.act(async () => root.render(React.createElement(loadCareers(settings), { route: { params }, navigation: {} })));
    const button = label => [...app.querySelectorAll('button')].find(item => item.textContent.trim() === label);
    await check(app, button);
  } finally {
    await React.act(async () => root.unmount());
    dom.window.close();
    delete global.window;
    delete global.document;
    delete global.IS_REACT_ACT_ENVIRONMENT;
  }
}

test('mobile volunteer opportunities open a separate free form and Back returns to the list', async () => {
  await withCareers({ is_active: false, volunteer_applications_enabled: true }, {}, async (app, button) => {
    assert.equal(app.querySelector('[placeholder="Full name"]'), null);
    await React.act(async () => button(copy.apply_volunteer).click());
    assert.ok(app.querySelector('[placeholder="Full name"]'));
    assert.doesNotMatch(app.textContent, /Application track|Paystack/);
    await React.act(async () => button('Back').click());
    assert.equal(app.querySelector('[placeholder="Full name"]'), null);
    assert.ok(button(copy.apply_volunteer));
  });
});

test('closed mobile recruitment keeps a role deep link from opening a form', async () => {
  await withCareers({ is_active: false, volunteer_applications_enabled: false }, { type: 'volunteer', role: '31' }, async app => {
    assert.match(app.textContent, /Recruitment is currently closed/);
    assert.equal(app.querySelector('[placeholder="Full name"]'), null);
  });
});
