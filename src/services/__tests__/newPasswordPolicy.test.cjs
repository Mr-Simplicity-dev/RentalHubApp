const test = require('node:test');
const assert = require('node:assert/strict');
const { isPasswordWithinByteLimit, passwordPattern } = require('../../utils/newPasswordPolicy.cjs');

test('mobile reset enforces the existing server password complexity', () => {
  assert.equal(passwordPattern.test('Aa1!aaaaaa'), true);
  assert.equal(passwordPattern.test('Aa1!aa'), false);
  assert.equal(passwordPattern.test('aa1!aaaaaa'), false);
});

test('mobile length agrees with UTF-8 byte count at the boundary', () => {
  for (const password of ['a'.repeat(72), 'é'.repeat(36), '🟢'.repeat(18), 'a'.repeat(69) + '\uD800']) {
    assert.equal(Buffer.byteLength(password, 'utf8'), 72);
    assert.equal(isPasswordWithinByteLimit(password), true);
    assert.equal(isPasswordWithinByteLimit(password + 'x'), false);
  }
});
