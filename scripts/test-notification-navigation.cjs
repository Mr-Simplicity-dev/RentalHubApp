const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { transformSync } = require('@babel/core');

const compile = (file) => transformSync(
  fs.readFileSync(path.join(__dirname, '..', file), 'utf8'),
  { configFile: false, babelrc: false, plugins: ['@babel/plugin-transform-modules-commonjs'] }
).code;

const loadNavigationRef = () => {
  const module = { exports: {} };
  const calls = [];
  const linkCalls = [];
  const state = { ready: true, routeNames: ['PropertyDetail', 'Messages', 'Notifications'] };
  const navigationRef = {
    isReady: () => state.ready,
    getRootState: () => ({ routeNames: state.routeNames }),
    navigate: (name, params) => calls.push({ name, params }),
  };
  vm.runInNewContext(compile('src/navigation/navigationRef.js'), {
    module,
    exports: module.exports,
    URL,
    URLSearchParams,
    require: (name) => {
      if (name === '@react-navigation/native') return { createNavigationContainerRef: () => navigationRef };
      if (name === 'react-native') return { Linking: { openURL: async (url) => linkCalls.push(url) } };
      throw new Error(`Unexpected module: ${name}`);
    },
  });
  return { ...module.exports, calls, linkCalls, state };
};

test('a property link from a notification opens the native detail screen with the property id', () => {
  const navigation = loadNavigationRef();
  assert.equal(navigation.openRentalHubLinkInApp('/properties/42'), true);
  assert.equal(JSON.stringify(navigation.calls), JSON.stringify([{ name: 'PropertyDetail', params: { id: '42' } }]));
});

test('missed calls open call history and exact payment records use the authorised payment screen', () => {
  const navigation = loadNavigationRef();
  navigation.state.routeNames = ['Notifications', 'PaymentHistory', 'PropertyDetail'];
  assert.equal(navigation.openNotificationDestination({ screen: 'CallHistory', type: 'missed_call' }), true);
  assert.equal(navigation.calls[0].name, 'Notifications');
  assert.ok(navigation.calls[0].params.openMissedCalls);
  assert.equal(navigation.openRentalHubLinkInApp('/payment-history?paymentId=19'), true);
  assert.equal(navigation.calls[1].name, 'PaymentHistory');
  assert.equal(navigation.calls[1].params.paymentId, '19');
  assert.equal(navigation.openNotificationDestination({ related_type: 'property', related_id: 42 }), true);
  assert.equal(navigation.calls[2].params.id, '42');
});

test('push and in-app notification taps use the shared destination handler', () => {
  const context = fs.readFileSync(path.join(__dirname, '..', 'src/context/NotificationContext.js'), 'utf8');
  const screen = fs.readFileSync(path.join(__dirname, '..', 'src/screens/dashboard/NotificationsScreen.js'), 'utf8');
  assert.match(context, /openNotificationDestination\(data\)/);
  assert.match(context, /openNotificationLink\(data\.link\)/);
  assert.match(context, /\^property_/);
  assert.match(context, /screen: 'Notifications'/);
  assert.match(screen, /openNotificationLink\(link\)/);
  assert.match(screen, /onPress=\{\(\) => handleOpen\(item\)\}/);
});

test('property push taps open the bell before the related property, and rejected notices open correction', () => {
  const navigation = loadNavigationRef();
  navigation.state.routeNames = ['MyProperties', 'Notifications', 'PropertyDetail'];
  assert.equal(navigation.openRentalHubLinkInApp('/my-properties?focus=42&action=fix'), true);
  assert.equal(JSON.stringify(navigation.calls[0]), JSON.stringify({ name: 'MyProperties', params: { focusPropertyId: '42' } }));
  assert.equal(navigation.openNotificationDestination({ type: 'property_rejected', related_id: 42 }), true);
  assert.equal(JSON.stringify(navigation.calls[1]), JSON.stringify({ name: 'MyProperties', params: { focusPropertyId: '42', action: 'fix' } }));
});

test('unmapped RentalHub notifications open the safe website destination, not arbitrary websites', async () => {
  const navigation = loadNavigationRef();
  assert.equal(await navigation.openNotificationLink('/account/update'), true);
  assert.deepEqual(navigation.linkCalls, ['https://rentalhub.com.ng/account/update']);
  assert.equal(await navigation.openNotificationLink('https://example.com/account/update'), false);
  assert.equal(await navigation.openNotificationLink('//example.com/account/update'), false);
  assert.deepEqual(navigation.linkCalls, ['https://rentalhub.com.ng/account/update']);
});

test('staff identity notification links open the role-protected management or personal entry', () => {
  const navigation = loadNavigationRef();
  navigation.state.routeNames = ['MyStaffIdentity', 'StaffIdentityManagement'];
  assert.equal(navigation.openRentalHubLinkInApp('/my-staff-identity'), true);
  assert.equal(navigation.calls[0].name, 'MyStaffIdentity');
  assert.equal(navigation.openRentalHubLinkInApp('/super-admin?tab=staff_identity'), true);
  assert.equal(navigation.calls[1].name, 'StaffIdentityManagement');
  navigation.state.routeNames = ['Notifications'];
  assert.equal(navigation.openRentalHubLinkInApp('/staff-identity-management'), false);
});

test('admin notifications open the specific mobile verification or appeal screen', () => {
  const navigation = loadNavigationRef();
  navigation.state.routeNames = ['AdminVerifications', 'AdminAppeals', 'SuperAdminDashboard'];
  assert.equal(navigation.openRentalHubLinkInApp('/super-admin?tab=verifications'), true);
  assert.deepEqual(navigation.calls[0], { name: 'AdminVerifications', params: undefined });
  assert.equal(navigation.openRentalHubLinkInApp('/admin/appeals/84'), true);
  assert.equal(navigation.calls[1].name, 'AdminAppeals');
  assert.equal(navigation.calls[1].params.appealId, '84');
});

test('admin property notifications open the native property approvals list', () => {
  const navigation = loadNavigationRef();
  navigation.state.routeNames = ['AdminProperties'];
  assert.equal(navigation.openRentalHubLinkInApp('/admin/properties?review=pending'), true);
  assert.equal(JSON.stringify(navigation.calls[0]), JSON.stringify({ name: 'AdminProperties', params: { pending: true } }));
  assert.equal(navigation.openRentalHubLinkInApp('/admin/properties'), true);
  assert.equal(navigation.calls[1].name, 'AdminProperties');
  assert.equal(navigation.calls[1].params, undefined);
});

test('staff property request alerts use the native queue, including earlier website links', async () => {
  const navigation = loadNavigationRef();
  navigation.state.routeNames = ['AdminPropertyRequests'];
  for (const data of [
    { type: 'tenant_property_request', link: '/admin/super-support-dashboard' },
    { notification_type: 'tenant_property_request_assignment', action_url: '/admin?tab=property_requests' },
    { type: 'tenant_property_request_lga_admin', link: '/admin?tab=property_requests' },
  ]) assert.equal(navigation.openNotificationDestination(data), true);

  assert.equal(await navigation.openNotificationLink('/admin?tab=property_requests'), true);
  assert.equal(await navigation.openNotificationLink('https://rentalhub.com.ng/admin/state-support-dashboard?tab=property_requests'), true);
  assert.deepEqual(navigation.calls.map(call => call.name), Array(5).fill('AdminPropertyRequests'));
  assert.deepEqual(navigation.linkCalls, []);
  assert.equal(navigation.isPropertyRequestQueueNotification({ type: 'tenant_property_request_landlord' }), false);

  navigation.state.routeNames = ['Notifications'];
  assert.equal(navigation.openNotificationDestination({ type: 'tenant_property_request' }), false);
  assert.equal(await navigation.openNotificationLink('/admin?tab=property_requests'), false);
  assert.deepEqual(navigation.linkCalls, []);
});


test('notification search groups newest updates by local day across months and years', () => {
  const { getNotificationSections } = require('../src/utils/notificationSections.cjs');
  const items = [
    { id: 1, title: 'Rent reminder', created_at: '2025-12-13T12:00:00' },
    { id: 2, title: 'Viewing', body: 'Meet Amína at Ikeja', created_at: '2026-12-13T09:00:00' },
    { id: 3, title: 'Viewing confirmed', created_at: '2026-12-13T18:00:00' },
    { id: 4, title: 'Undated alert', created_at: 'invalid' },
    { id: 5, title: 'Rent receipt', created_at: '2026-11-13T18:00:00' },
  ];
  const grouped = getNotificationSections(items, '', 'en', 'Date unavailable');
  assert.deepEqual(grouped.map(section => section.title), [
    '13 December 2026', '13 November 2026', '13 December 2025', 'Date unavailable',
  ]);
  assert.deepEqual(grouped.map(section => section.data.map(item => item.id)), [[3, 2], [5], [1], [4]]);
  assert.deepEqual(getNotificationSections(items, 'AMINA ikeja', 'en')[0].data.map(item => item.id), [2]);
  assert.deepEqual(getNotificationSections(items, 'unmatched', 'en'), []);
  assert.deepEqual(items.map(item => item.id), [1, 2, 3, 4, 5]);
});
