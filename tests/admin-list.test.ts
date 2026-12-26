import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keepOrder, matches, toHalalas } from '../src/lib/admin-list';
test('toHalalas: ريال إلى هللات، والأرقام العربية، ويرفض غير الصالح', () => {
  for (const [v, h] of [['25', 2500], ['25.5', 2550], [' 19,99 ', 1999], ['٢٥٫٥', 2550], ['0', 0]] as const) assert.equal(toHalalas(v), h);
  for (const v of ['', '-5', '1.234', '1e3', 'abc', '5 5']) assert.equal(toHalalas(v), null);
});
test('matches: كل الكلمات بأي ترتيب، والفارغ يطابق الكل', () => {
  assert.ok(matches('', 'أي شيء')); assert.ok(matches('شهر قيم', 'قيم باس شهر')); assert.ok(!matches('قيم سنة', 'قيم باس شهر'));
});
test('keepOrder: الترتيب ثابت والجديد في الآخر', () => {
  assert.deepEqual(keepOrder([{ id: 'c' }, { id: 'n' }, { id: 'a' }], ['a', 'b', 'c']).map((r) => r.id), ['a', 'c', 'n']);
});
