const DAY_MS = 24 * 60 * 60 * 1000;
const NATIONAL_REPORT_ROLES = new Set(['super_support_admin', 'super_admin']);

const REPORTS = {
  tickets: {
    label: 'Support tickets',
    path: '/support/tickets',
    filename: 'support-tickets-report.csv',
    dates: ['created_at'],
    columns: ['id', 'subject', 'category', 'priority', 'status', 'state', 'lga', 'escalation_department',
      'escalation_status', 'sla_status', 'sla_due_at', 'created_at', 'resolved_at'],
  },
  migration: {
    label: 'Migration requests',
    path: '/state-migrations/support/queue',
    params: { stage: 'all' },
    filename: 'migration-queue-report.csv',
    dates: ['requested_at', 'created_at'],
    columns: ['id', 'user_id', 'user_type', 'from_state', 'to_state', 'status', 'requested_at', 'reviewed_at'],
  },
  audit: {
    label: 'Migration audit trail',
    path: '/state-migrations/support/audit',
    filename: 'migration-audit-trail.csv',
    dates: ['created_at'],
    columns: ['id', 'request_id', 'action', 'direction', 'decision', 'actor_role', 'from_state',
      'to_state', 'status', 'created_at'],
  },
};

const QUICK_REPORTS = {
  daily: { type: 'migration', days: 1, label: 'Daily Migration Summary', filename: 'daily-migration-summary.csv' },
  weekly: { type: 'tickets', days: 7, label: 'Weekly Performance Report', filename: 'weekly-performance-report.csv' },
  monthly: { type: 'audit', days: 30, label: 'Monthly Audit Trail', filename: 'monthly-audit-trail.csv' },
};

function dateBoundary(value) {
  const date = String(value || '').trim();
  if (!date) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error('Enter dates as YYYY-MM-DD.');
  const time = Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date) {
    throw Error('Enter a valid calendar date.');
  }
  return time;
}

function getReportRequest({ role, type, preset, start, end, now = Date.now() }) {
  if (!NATIONAL_REPORT_ROLES.has(role)) throw Error('National Support access is required.');
  const quick = preset ? QUICK_REPORTS[preset] : null;
  if (preset && !Object.hasOwn(QUICK_REPORTS, preset)) throw Error('Choose a valid report.');
  const reportType = quick?.type || type;
  if (!Object.hasOwn(REPORTS, reportType)) throw Error('Choose a valid report.');
  const report = REPORTS[reportType];
  const from = quick ? now - quick.days * DAY_MS : dateBoundary(start);
  const through = quick ? now : dateBoundary(end);
  if (from != null && through != null && from > through) {
    throw Error('The end date must be on or after the start date.');
  }
  return {
    ...report, label: quick?.label || report.label, filename: quick?.filename || report.filename,
    from, until: through != null ? (quick ? through + 1 : through + DAY_MS) : null,
  };
}

function csvCell(value) {
  const text = String(value ?? '');
  const safe = typeof value === 'string' && (/^[\t\r\n]/.test(text) || /^[\s\uFEFF]*[=+@\-]/u.test(text))
    ? "'" + text
    : text;
  return '"' + safe.replace(/"/g, '""') + '"';
}

function buildReportCsv(rows, report) {
  const selected = rows.filter(row => {
    if (report.from == null && report.until == null) return true;
    const time = Date.parse(report.dates.map(key => row[key]).find(Boolean));
    return Number.isFinite(time) && (report.from == null || time >= report.from)
      && (report.until == null || time < report.until);
  });
  return {
    rowCount: selected.length,
    csv: [report.columns.join(','), ...selected.map(row => report.columns.map(key => csvCell(row[key])).join(','))].join('\r\n'),
  };
}

module.exports = { REPORTS, QUICK_REPORTS, getReportRequest, buildReportCsv };
