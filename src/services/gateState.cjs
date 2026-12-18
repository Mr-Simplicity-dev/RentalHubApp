// Pure gate-state logic shared by the app and node tests. A "gate" is a
// compulsory step (survey chunk / Part A, MFA verification or enrolment,
// NIN capture) that must survive backgrounding and process death and may
// only be cleared by a server-confirmed completion — never by the app
// being backgrounded, restarted, or a partial profile payload arriving.

const GATE_TYPES = ['survey', 'mfa', 'mfa_enrollment', 'nin'];

// The survey blocks the dashboard only while the server says it is
// required, the account is not exempt/completed, and either Part A is
// unfinished or a compulsory chunk gate is open.
const surveyGateRequired = (status) =>
  Boolean(
    status &&
      status.required &&
      !status.exempt &&
      !status.completed &&
      (status.chunk?.gate || !status.part_a_done)
  );

const surveyGateSignature = (status) =>
  status
    ? `${status.part_a_done ? 'chunk' : 'part-a'}:${(status.chunk?.next_keys || []).join(',')}`
    : '';

// NIN capture is required for accounts whose identity document is a NIN
// that has not been supplied/verified yet.
const userNeedsNin = (user) =>
  Boolean(
    user &&
      user.identity_document_type === 'nin' &&
      !user.nin &&
      !user.nin_verified
  );

// Merge a persisted gate record: setting a gate stamps it, clearing
// removes only that gate, unknown gate types are ignored.
const applyGateChange = (current, type, pending, detail, now) => {
  const next = { ...(current && typeof current === 'object' ? current : {}) };
  if (!GATE_TYPES.includes(type)) return next;
  if (pending) {
    next[type] = { ...(detail || {}), since: next[type]?.since || now || Date.now() };
  } else {
    delete next[type];
  }
  return next;
};

const hasPendingGate = (record, type) =>
  Boolean(record && typeof record === 'object' && record[type]);

module.exports = {
  GATE_TYPES,
  surveyGateRequired,
  surveyGateSignature,
  userNeedsNin,
  applyGateChange,
  hasPendingGate,
};
