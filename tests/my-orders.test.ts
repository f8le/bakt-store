import { test, beforeEach, before } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'a'.repeat(30) });
const A = '0b6e2a52-3f0e-4d5e-9d57-8a3f3a5f1c11';
let calls: { url: string; body: any }[] = []; let reply: () => Response;
globalThis.fetch = (async (url: any, init: any) => {
  calls.push({ url: decodeURIComponent(String(url)), body: init?.body ? JSON.parse(init.body) : undefined });
  return reply();
}) as any;
beforeEach(() => { calls = []; reply = () => Response.json(1); });
const sb = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
let M: typeof import('../src/lib/my-orders');
before(async () => { M = await import('../src/lib/my-orders'); });

test('hideMyOrders: يرفض أي جسم غير صريح (لا حذف للكل بالخطأ)', async () => {
  for (const body of [null, {}, { all: false }, { orderId: 'x' }, { orderId: A, all: true }, { orderId: A, user_id: A }])
    await assert.rejects(M.hideMyOrders(sb(), body), JSON.stringify(body));
  assert.equal(calls.length, 0);
});
test('hideMyOrders: طلب واحد يمرر معرّفه، والكل يمرر null', async () => {
  await M.hideMyOrders(sb(), { orderId: A });
  await M.hideMyOrders(sb(), { all: true });
  assert.match(calls[0].url, /rpc\/hide_my_orders/);
  assert.deepEqual(calls.map((c) => c.body), [{ p_order: A }, { p_order: null }]);
});
test('hideMyOrders: طلب مدفوع أو لغيره (0 صفوف) → 409', async () => {
  reply = () => Response.json(0);
  await assert.rejects(M.hideMyOrders(sb(), { orderId: A }), (e: any) => e.status === 409);
});
test('listMyOrders: مقيّد بصاحب الحساب، والمخفي يظهر إن كان مدفوعًا', async () => {
  reply = () => Response.json([]);
  await M.listMyOrders(sb(), A);
  assert.match(calls[0].url, new RegExp(`user_id=eq.${A}`));
  assert.match(calls[0].url, /or=\(hidden_by_customer_at\.is\.null,payment_status\.in\.\(paid,refunded\)\)/);
});
