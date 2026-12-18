const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  surveyGateRequired,
  surveyGateSignature,
  userNeedsNin,
  applyGateChange,
  hasPendingGate,
} = require('../src/services/gateState.cjs');

test('survey gate required only while server requires an unfinished gate', () => {
  assert.equal(surveyGateRequired({ required: true, part_a_done: false }), true);
  assert.equal(
    surveyGateRequired({ required: true, part_a_done: true, chunk: { gate: true, next_keys: ['a'] } }),
    true
  );
  assert.equal(surveyGateRequired({ required: true, part_a_done: true, chunk: { gate: false } }), false);
  assert.equal(surveyGateRequired({ required: true, part_a_done: false, completed: true }), false);
  assert.equal(surveyGateRequired({ required: true, part_a_done: false, exempt: true }), false);
  assert.equal(surveyGateRequired({ required: false, part_a_done: false }), false);
  assert.equal(surveyGateRequired(null), false);
  assert.equal(
    surveyGateSignature({ part_a_done: true, chunk: { next_keys: ['a', 'b'] } }),
    'chunk:a,b'
  );
});

test('nin gate derives from identity flags only', () => {
  assert.equal(userNeedsNin({ identity_document_type: 'nin' }), true);
  assert.equal(userNeedsNin({ identity_document_type: 'nin', nin_verified: true }), false);
  assert.equal(userNeedsNin({ identity_document_type: 'nin', nin: '12345678901' }), false);
  assert.equal(userNeedsNin({ identity_document_type: 'passport' }), false);
  assert.equal(userNeedsNin(null), false);
});

test('persisted gate survives until explicitly cleared, per gate type', () => {
  let record = applyGateChange({}, 'survey', true, { signature: 'part-a:' }, 1000);
  record = applyGateChange(record, 'mfa', true, {}, 2000);
  // Re-asserting keeps the original stamp and other gates.
  record = applyGateChange(record, 'survey', true, { signature: 'chunk:a' }, 3000);
  assert.equal(record.survey.since, 1000);
  assert.equal(record.survey.signature, 'chunk:a');
  assert.equal(hasPendingGate(record, 'mfa'), true);
  record = applyGateChange(record, 'mfa', false);
  assert.equal(hasPendingGate(record, 'mfa'), false);
  assert.equal(hasPendingGate(record, 'survey'), true);
  // Unknown types never enter the record.
  assert.deepEqual(applyGateChange({}, 'bogus', true), {});
});
