const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const { runInNewContext } = require('node:vm');
const React = require('react');
const { createRoot } = require('react-dom/client');
const { transformSync } = require('@babel/core');
const { JSDOM } = createRequire(path.resolve(__dirname, '../../client/package.json'))('jsdom');

test('Customer Support shows the detailed report and keeps the working shortcuts together', async () => {
  const file = path.resolve(__dirname, '../src/screens/service-admin/ServiceOperationsDashboardScreen.js');
  const source = transformSync(fs.readFileSync(file, 'utf8'), {
    configFile: false, babelrc: false, filename: file,
    plugins: ['@babel/plugin-transform-react-jsx', '@babel/plugin-transform-modules-commonjs'],
  }).code;
  let reportRequests = 0;
  const report = {
    open_tickets: 125, in_progress_tickets: 6, closed_tickets: 31,
    escalated_tickets: 4, avg_response_hours: 2.5, total_admins: 9,
  };
  const wrapper = ({ children, title }) => React.createElement('section', null, title, children);
  const buttonBoard = ({ groups }) => groups.flatMap(group =>
    group.items.map(item => React.createElement('button', { key: item.label, onClick: item.onPress }, item.label))
  );
  const dependencies = {
    react: React,
    'react-native-toast-message': { show: () => assert.fail('Unexpected dashboard error') },
    './TransportWorkspaceScreen': {},
    '../../context/AuthContext': { AuthContext: React.createContext({ user: { user_type: 'super_support_admin' } }) },
    '../../hooks/useAdminNotificationHeader': () => {},
    '../../components/admin/AdminAccountActions': () => null,
    '../../services/serviceAdminService': { serviceAdminService: {
      getSupportTickets: () => assert.fail('Ticket counts should come from the summary endpoint'),
    } },
    '../../services/supportService': { supportService: {
      getDashboard: async () => { reportRequests++; return { dashboard: report }; },
    } },
    '../../utils/http': { pickObject: (value, [key]) => value[key] },
    '../../theme': { colors: {} },
    '../../components/dashboard/DashboardKit': {
      DashboardScreen: wrapper, DashboardSection: wrapper, MetricGrid: wrapper,
      MetricCard: ({ label, value }) => React.createElement('p', null, `${label}: ${value}`),
      StatusCard: ({ name }) => React.createElement('h1', null, name),
      MainActions: ({ actions }) => actions.map(a => React.createElement('button', { key: a.label, onClick: a.onPress }, a.label)),
      ServiceGrid: ({ services }) => services.map(s => React.createElement('button', { key: s.label, onClick: s.onPress }, s.label)),
      AlertBanner: ({ title, onPress }) => React.createElement('button', { onClick: onPress }, title),
      PromoCard: ({ title, actionLabel, onPress }) => React.createElement('button', { onClick: onPress }, actionLabel || title),
    },
    '../../components/dashboard/WorkspaceBoard': buttonBoard,
    '../../components/dashboard/PropertyProtectionEntry': () => 'Property Protection',
    '../../components/dashboard/NationalSupportReports': () => 'Download reports',
  };
  const module = { exports: {} };
  runInNewContext(source, {
    module, exports: module.exports,
    require: key => { assert.ok(key in dependencies, `Unexpected import: ${key}`); return dependencies[key]; },
  }, { filename: file });

  const dom = new JSDOM('<div id="root"></div>');
  global.window = dom.window;
  global.document = dom.window.document;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.getElementById('root');
  const root = createRoot(host);
  const destinations = [];
  try {
    await React.act(async () => root.render(React.createElement(module.exports.default, {
      navigation: { setOptions: () => {}, navigate: route => destinations.push(route) },
    })));
    assert.equal(reportRequests, 1);
    for (const metric of ['Total tickets: 162', 'Open: 125', 'In progress: 6', 'Resolved: 31', 'Escalated: 4', 'Support staff: 9', 'Average response (hours): 2.5']) {
      assert.ok(host.textContent.includes(metric), metric);
    }
    assert.ok(host.textContent.includes('Property Protection'));
    assert.ok(host.textContent.includes('Download reports'));
    const buttons = [...host.querySelectorAll('button')];
    assert.ok(!buttons.some(button => button.textContent === 'Support Dashboard'));
    // Destinations live once in the circular actions; the old duplicated
    // workspace board below must not repeat them.
    assert.equal(buttons.filter(button => button.textContent === 'Tickets').length, 1);
    assert.ok(!buttons.some(button => button.textContent === 'Support Tickets'));
    assert.ok(!buttons.some(button => button.textContent === 'Assisted registration'));
    buttons.find(button => button.textContent === 'Tickets').click();
    buttons.find(button => button.textContent === 'Register').click();
    assert.deepEqual(destinations, ['SupportTickets', 'AssistedRegistration']);
    const { AuthContext } = dependencies['../../context/AuthContext'];
    await React.act(async () => root.render(React.createElement(AuthContext.Provider, {
      value: { user: { user_type: 'state_support_admin' } },
    }, React.createElement(module.exports.default, { navigation: { setOptions() {} } }))));
    assert.ok(!host.textContent.includes('Download reports'));
  } finally {
    await React.act(async () => root.unmount());
    dom.window.close();
  }
});
