import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applePayEnabled, formMethods } from '../src/lib/payment-methods';

test('أبل باي مخفي ما لم يُفعَّل صراحة', () => {
  for (const v of [undefined, '', 'off', 'true', '0']) assert.equal(applePayEnabled(v), false);
  assert.equal(applePayEnabled(' On '), true);
  assert.deepEqual(formMethods(false, 'BAKT'), { methods: ['creditcard'] });
});
test('عند التفعيل: البطاقات باقية مع إعداد أبل باي', () => {
  const m = formMethods(true, 'BAKT');
  assert.deepEqual(m.methods, ['applepay', 'creditcard']);
  assert.equal(m.apple_pay?.country, 'SA');
});
