import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stockStatus } from '../src/lib/stock-status';
import { parseLines } from '../src/lib/inventory-lines';

test('stockStatus: الأولوية موقوف ← مغلق ← نفد ← منخفض ← متوفر', () => {
  const b = { is_active: true, sales_paused: false, available: 10, low_stock_threshold: 5 };
  assert.equal(stockStatus(b), 'ok');
  assert.equal(stockStatus({ ...b, available: 5 }), 'low');
  assert.equal(stockStatus({ ...b, available: 0 }), 'out');
  assert.equal(stockStatus({ ...b, available: 0, sales_paused: true }), 'paused');
  assert.equal(stockStatus({ ...b, is_active: false, sales_paused: true }), 'hidden');
  assert.equal(stockStatus({ ...b, available: 0, low_stock_threshold: 0 }), 'out');
});
test('parseLines: سطر لكل عنصر، يزيل الفراغات وعلامات الاقتباس ويتجاهل الفارغ', () => {
  assert.deepEqual(parseLines('A\r\n  B  \n\n"user@x.com:pass"\n   \n'), ['A', 'B', 'user@x.com:pass']);
});

test('stockStatus: منتج بالطلب بلا مخزون = «بالطلب» لا «نفد»، والإغلاق اليدوي يغلبه', () => {
  const b = { is_active: true, sales_paused: false, available: 0, low_stock_threshold: 5, allow_backorder: true };
  assert.equal(stockStatus(b), 'backorder');
  assert.equal(stockStatus({ ...b, allow_backorder: false }), 'out');
  assert.equal(stockStatus({ ...b, sales_paused: true }), 'paused');
  assert.equal(stockStatus({ ...b, available: 3 }), 'low');
});
