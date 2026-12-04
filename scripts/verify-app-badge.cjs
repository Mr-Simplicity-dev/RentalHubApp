const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { transformSync } = require('@babel/core');

const code = transformSync(fs.readFileSync('src/services/appBadgeService.js', 'utf8'), {
  configFile: false, babelrc: false, plugins: ['@babel/plugin-transform-modules-commonjs'],
}).code;

function setup(os = 'android', supported = true, withNative = false) {
  const calls = { badges: [], summaries: [], dismissed: [], events: [], nativeSummaries: [], nativeConfig: [] };
  const state = { total: 10, disabled: false, summaryFails: false };
  const notifications = {
    AndroidImportance: { LOW: 2 },
    setNotificationChannelAsync: async () => {},
    getPermissionsAsync: async () => ({ granted: true }),
    scheduleNotificationAsync: async value => {
      if (state.summaryFails) throw Error('summary unavailable');
      calls.summaries.push(value);
    },
    dismissNotificationAsync: async id => calls.dismissed.push(id),
    cancelScheduledNotificationAsync: async () => {},
    setBadgeCountAsync: async value => { calls.badges.push(value); return supported; },
  };
  const service = {
    getUnreadActivity: async () => ({ data: { total: state.total } }),
    getUnreadCount: async () => ({ data: { count: state.total } }),
  };
  const modules = {
    '../i18n/interfaceRuntime.cjs': { translateUi: value => value },
    'react-native': { Platform: { OS: os }, NativeModules: withNative ? { RentalHubIncomingCalls: {
      configureUnreadSummary: (...args) => calls.nativeConfig.push(args),
      updateUnreadSummary: async (...args) => calls.nativeSummaries.push(args),
    } } : {} },
    'expo-notifications': notifications,
    './notificationService': { notificationService: service },
    './messageService': { messageService: { getUnreadCount: async () => { throw Error('offline'); } } },
    './appSettingsService': {
      getAppSettings: async () => ({ notificationBadges: !state.disabled }),
      subscribeAppSettings: () => () => {},
    },
    './mobileDiagnosticsService': { trackMobileEvent: (name, metadata) => calls.events.push([name, metadata]) },
  };
  const context = { exports: {}, require: name => {
    assert.ok(modules[name], name);
    return modules[name];
  } };
  vm.runInNewContext(code, context);
  return { api: context.exports, calls, state, service };
}

(async () => {
  for (const [os, supported] of [['android', true], ['android', false], ['ios', true]]) {
    const { api, calls, state } = setup(os, supported);
    await api.syncAppIconBadge();
    state.total = 9;
    await api.syncAppIconBadge();
    state.total = 0;
    await api.syncAppIconBadge();
    assert.deepEqual(calls.badges, [10, 9, 0]);
    assert.deepEqual(calls.summaries.map(item => item.content.badge), os === 'android' ? [10, 9] : []);
    if (os === 'android') assert.ok(calls.dismissed.includes('rentalhub-unread-summary'));
    await api.syncAppIconBadge('foreground_poll');
    assert.equal(calls.events.filter(([name]) => name === 'app_icon_badge_synced').length, 3);
    state.disabled = true;
    state.total = 12;
    await api.syncAppIconBadge();
    assert.equal(calls.badges.at(-1), 0);
  }
  {
    const { api, calls, service, state } = setup('android', true, true);
    service.getUnreadActivity = async () => ({ data: { total: 10, unread_notifications: 7, unread_messages: 3, unread_missed_calls: 2, unread_other_updates: 5, as_of: 123456 } });
    await api.syncAppIconBadge();
    assert.deepEqual(calls.nativeSummaries[0].slice(0, 5), [10, 2, 3, 5, 123456]);
    assert.equal(calls.summaries.length, 0);
    assert.ok(calls.dismissed.includes('rentalhub-unread-summary'));
    state.disabled = true;
    await api.syncAppIconBadge();
    assert.equal(calls.nativeConfig.at(-1)[0], false);
    assert.equal(calls.nativeSummaries.at(-1)[0], 0);
  }
  {
    const { api, calls, service } = setup();
    await api.syncAppIconBadge();
    service.getUnreadActivity = async () => { throw Error('offline'); };
    await assert.rejects(api.syncAppIconBadge(), /Unread counts unavailable/);
    assert.deepEqual(calls.badges, [10]);
  }
  {
    const { api, calls, state } = setup();
    state.summaryFails = true;
    await api.syncAppIconBadge();
    await api.syncAppIconBadge('foreground_poll');
    assert.equal(calls.events.filter(([name]) => name === 'app_icon_badge_summary_failed').length, 1);
    assert.equal(calls.events.filter(([name]) => name === 'app_icon_badge_synced').length, 1);
  }
  for (const logout of [false, true]) {
    const { api, calls, service } = setup();
    let resolve;
    let started;
    const ready = new Promise(done => { started = done; });
    service.getUnreadActivity = () => new Promise(done => { resolve = done; started(); });
    const old = api.syncAppIconBadge();
    await ready;
    if (logout) await api.resetBadgeSession();
    else {
      service.getUnreadActivity = async () => ({ data: { total: 9 } });
      await api.syncAppIconBadge();
    }
    resolve({ data: { total: 10 } });
    assert.equal((await old).stale, true);
    assert.deepEqual(calls.badges, [logout ? 0 : 9]);
  }
  console.log('Badge checks passed: Android numbers/dot fallback, iOS, 10 → 9 → 0, disabled badges, partial outages, overlapping refreshes and logout.');
})().catch(error => { console.error(error); process.exitCode = 1; });
