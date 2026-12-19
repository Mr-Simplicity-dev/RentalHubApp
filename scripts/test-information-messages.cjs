'use strict';
const test = require('node:test');
const assert = require('node:assert');
const {
  classifyInformationMessage,
  createInformationQueue,
  SUCCESS_AUTO_DISMISS_MS,
} = require('../src/services/informationMessages.cjs');

test('login security check is important', () => {
  assert.strictEqual(
    classifyInformationMessage({ type: 'error', message: 'Please complete the security check.' }),
    'important'
  );
});

test('payment, gate, permission and account restriction are important', () => {
  for (const message of [
    'Payment failed. Your card was declined.',
    'Withdrawal rejected by the bank.',
    'Two-factor authentication required.',
    'Please complete your NIN verification to continue.',
    'Permission denied for this dashboard.',
    'Your account is suspended. Contact support.',
    'Insufficient balance for this rent payment.',
  ]) {
    assert.strictEqual(classifyInformationMessage({ type: 'error', message }), 'important', message);
  }
});

test('routine load and validation errors stay ordinary', () => {
  for (const message of [
    'Failed to load payments.',
    'Failed to load properties. Try again later.',
    'Please enter a valid email address.',
    'Title is required.',
    'No internet connection.',
    'Could not load dashboard data.',
  ]) {
    assert.strictEqual(classifyInformationMessage({ type: 'error', message }), 'ordinary', message);
  }
});

test('success is success, explicit importance wins', () => {
  assert.strictEqual(classifyInformationMessage({ type: 'success', message: 'Saved.' }), 'success');
  assert.strictEqual(
    classifyInformationMessage({ type: 'success', message: 'Saved.', importance: 'important' }),
    'important'
  );
  assert.strictEqual(
    classifyInformationMessage({ type: 'error', message: 'Payment failed.', importance: 'ordinary' }),
    'ordinary'
  );
});

test('one important modal at a time, queue, dedupe, close advances', () => {
  let clock = 1000;
  const q = createInformationQueue({ now: () => clock });
  q.push({ type: 'error', message: 'Payment failed.' });
  q.push({ type: 'error', message: 'Payment failed.' }); // duplicate, dropped
  q.push({ type: 'error', message: 'Account is suspended.' });
  let s = q.getState();
  assert.strictEqual(s.important.message, 'Payment failed.');
  assert.strictEqual(s.importantQueueLength, 1);
  q.closeImportant();
  s = q.getState();
  assert.strictEqual(s.important.message, 'Account is suspended.');
  q.closeImportant();
  assert.strictEqual(q.getState().important, null);
  clock += 10000; // after dedupe window the same words may show again
  q.push({ type: 'error', message: 'Payment failed.' });
  assert.strictEqual(q.getState().important.message, 'Payment failed.');
});

test('success auto-dismiss contract and never covers important', () => {
  assert.strictEqual(SUCCESS_AUTO_DISMISS_MS, 2500);
  const q = createInformationQueue();
  const item = q.push({ type: 'success', message: 'Profile updated.' });
  assert.strictEqual(q.getState().success.message, 'Profile updated.');
  q.clearSuccess(item.id);
  assert.strictEqual(q.getState().success, null);
  q.push({ type: 'error', message: 'Payment failed.' });
  assert.strictEqual(q.push({ type: 'success', message: 'Saved.' }), null);
  assert.strictEqual(q.getState().success, null);
});

test('ordinary cards persist until closed and are capped', () => {
  const q = createInformationQueue();
  const a = q.push({ type: 'error', message: 'Failed to load A.' });
  q.push({ type: 'error', message: 'Failed to load B.' });
  q.push({ type: 'info', message: 'Update available.' });
  q.push({ type: 'error', message: 'Failed to load C.' });
  assert.strictEqual(q.getState().ordinary.length, 3);
  q.closeOrdinary(q.getState().ordinary[0].id);
  assert.strictEqual(q.getState().ordinary.length, 2);
  assert.ok(a.id);
});
