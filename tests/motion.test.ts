import { test } from 'node:test';
import assert from 'node:assert/strict';
import { passwordScore, PASSWORD_LEVELS } from '../src/lib/password-strength';

test('passwordScore: قصيرة جدًا تحت 4 أحرف', () => {
  assert.equal(passwordScore(''), 0);
  assert.equal(passwordScore('abc'), 0);
});

test('passwordScore: يتدرج مع الطول وتنوع الأحرف', () => {
  assert.equal(passwordScore('abcd'), 1);
  assert.equal(passwordScore('abcdefgh'), 2);
  assert.equal(passwordScore('abcdefg1'), 2 + 1);
  assert.equal(passwordScore('Abcdef1!'), 4);
  assert.equal(passwordScore('aaaaaaaaaaaaaa'), 3); // طويلة جدًا تعوّض
});

test('passwordScore: لا يتجاوز 4، ولكل مستوى وصف ولون', () => {
  assert.equal(passwordScore('Abcdefghijklmnop1!xyz'), 4);
  assert.equal(PASSWORD_LEVELS.length, 5);
  for (const [w, t] of PASSWORD_LEVELS) { assert.ok(w); assert.match(t, /^--/); }
});

import { orderStep, ORDER_STEPS } from '../src/lib/order-steps';
test('orderStep: يتبع حالة الدفع والتسليم', () => {
  assert.equal(ORDER_STEPS.length, 4);
  assert.deepEqual(orderStep('pending', 'pending'), { current: 2, tone: 'brand' });
  assert.deepEqual(orderStep('paid', 'pending'), { current: 3, tone: 'brand' });
  assert.deepEqual(orderStep('paid', 'fulfilled'), { current: 4, tone: 'brand' });
  assert.deepEqual(orderStep('paid', 'failed'), { current: 3, tone: 'danger' });
  assert.deepEqual(orderStep('failed', 'pending'), { current: 2, tone: 'danger' });
  assert.equal(orderStep('refunded', 'fulfilled'), null);
});
