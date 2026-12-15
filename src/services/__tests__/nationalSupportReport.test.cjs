const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { transformSync } = require('@babel/core');
const helpers = require('../../utils/nationalSupportReports.cjs');

const { getReportRequest, buildReportCsv } = helpers;
const role = 'super_support_admin';
const now = Date.parse('2026-12-14T10:00:00Z');

test('quick reports use the existing scoped routes and each report’s real date field', () => {
  const daily = getReportRequest({ role, preset: 'daily', now });
  assert.equal(daily.path, '/state-migrations/support/queue');
  assert.deepEqual(daily.params, { stage: 'all' });
  const rows = [
    { id: 1, requested_at: '2026-12-13T10:00:00Z', user_id: 50 },
    { id: 2, requested_at: '2026-12-13T09:59:59Z' },
    { id: 3, requested_at: '2026-12-14T10:00:01Z' },
    { id: 4 },
  ];
  assert.equal(buildReportCsv(rows, daily).rowCount, 1);
  assert.equal(getReportRequest({ role, preset: 'weekly', now }).path, '/support/tickets');
  assert.equal(getReportRequest({ role, preset: 'monthly', now }).path, '/state-migrations/support/audit');
  assert.throws(() => getReportRequest({ role: 'state_support_admin', preset: 'weekly' }), /National Support/);
  assert.throws(() => getReportRequest({ role, type: 'finance' }), /valid report/);
});

test('custom reports validate dates, include the full end date and escape spreadsheet formulas', () => {
  assert.throws(() => getReportRequest({ role, type: 'tickets', start: '2026-02-30' }), /calendar date/);
  assert.throws(() => getReportRequest({ role, type: 'tickets', start: '2026-12-15', end: '2026-12-14' }), /end date/);
  const report = getReportRequest({ role, type: 'tickets', start: '2026-12-14', end: '2026-12-14' });
  const result = buildReportCsv([
    { id: 7, subject: ' =A1,"Name"', user_email: 'private@example.test', created_at: '2026-12-14T23:59:59.999Z' },
    { id: 8, subject: 'Outside the range', created_at: '2026-12-15T00:00:00Z' },
  ], report);
  assert.equal(result.rowCount, 1);
  assert.ok(result.csv.includes(`"' =A1,""Name"""`));
  assert.doesNotMatch(result.csv, /Outside the range|private@example.test|user_email/);
});

function loadService({ empty = false, shareError = false } = {}) {
  const file = path.resolve(__dirname, '../nationalSupportReportService.js');
  const code = transformSync(fs.readFileSync(file, 'utf8'), { filename: file, configFile: false, babelrc: false,
    plugins: ['@babel/plugin-transform-modules-commonjs'] }).code;
  const events = [];
  const dependencies = {
    './api': { get: async (url) => {
      events.push(['request', url]);
      return { data: { success: true, data: empty ? [] : [{ id: 1, subject: 'Power outage', created_at: now }] } };
    } },
    'expo-file-system': {
      Paths: { cache: 'cache' },
      Directory: class {
        create() { this.exists = true; events.push(['create directory']); }
        delete() { this.exists = false; events.push(['delete directory']); }
      },
      File: class {
        constructor(_folder, name) { this.uri = name; }
        create() { events.push(['create file', this.uri]); }
        write(text) { events.push(['write CSV', text]); }
      },
    },
    'expo-sharing': {
      isAvailableAsync: async () => true,
      shareAsync: async (uri, details) => {
        events.push(['share file', uri, details.mimeType]);
        if (shareError) throw Error('Share unavailable');
      },
    },
    '../utils/nationalSupportReports.cjs': helpers,
  };
  const module = { exports: {} };
  vm.runInNewContext(code, { module, exports: module.exports, require: name => {
    assert.ok(name in dependencies);
    return dependencies[name];
  } }, { filename: file });
  return { events, share: module.exports.shareNationalSupportReport };
}

test('Android and iOS share an actual CSV and remove its temporary folder even if sharing fails', async () => {
  const success = loadService();
  await success.share({ role, type: 'tickets' });
  assert.deepEqual(success.events[0], ['request', '/support/tickets']);
  assert.deepEqual(success.events.at(-2), ['share file', 'support-tickets-report.csv', 'text/csv']);
  assert.deepEqual(success.events.at(-1), ['delete directory']);
  const failed = loadService({ shareError: true });
  await assert.rejects(failed.share({ role, type: 'tickets' }), /Share unavailable/);
  assert.deepEqual(failed.events.at(-1), ['delete directory']);
  const empty = loadService({ empty: true });
  assert.equal((await empty.share({ role, type: 'tickets' })).rowCount, 0);
  assert.deepEqual(empty.events, [['request', '/support/tickets']]);
});
