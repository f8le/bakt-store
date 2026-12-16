import { test, beforeEach, before } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, {
  NEXT_PUBLIC_SITE_URL: 'https://shop.example.com', NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'a'.repeat(30), SUPABASE_SERVICE_ROLE_KEY: 's'.repeat(30),
});
const ME = { id: 'aaaaaaaa-0000-0000-0000-000000000001' }, PID = '11111111-0000-0000-0000-000000000001';
const UID = 'cccccccc-0000-0000-0000-000000000003';
const O1 = '0e000000-0000-0000-0000-000000000001', O2 = '0e000000-0000-0000-0000-000000000002';
type Call = { method: string; url: string; body: any };
let calls: Call[] = []; let routes: ((c: Call) => Response | undefined)[] = [];
globalThis.fetch = (async (url: any, init: any) => {
  const c: Call = { method: init?.method ?? 'GET', url: decodeURIComponent(String(url)), body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined };
  calls.push(c);
  for (const r of routes) { const res = r(c); if (res) return res; }
  return Response.json([]);
}) as any;
beforeEach(() => { calls = []; routes = []; Object.assign(process.env, { RESEND_API_KEY: 're_x', EMAIL_FROM: 'x <o@bakt.sa>' }); });
const on = (part: string, method: string, res: (c: Call) => Response) => routes.push((c) => c.url.includes(part) && c.method === method ? res(c) : undefined);

let A: typeof import('../src/lib/admin-actions'), S: typeof import('../src/lib/schemas'), O: typeof import('../src/lib/order-notify');
before(async () => { A = await import('../src/lib/admin-actions'); S = await import('../src/lib/schemas'); O = await import('../src/lib/order-notify'); });

test('ProductInput: البيع بلا مخزون مغلق افتراضيًا، ومدة التسليم افتراضية وبحد 40', () => {
  const v = S.ProductInput.parse({ name: 'x', slug: 'x', price_halalas: 100, product_type: 'subscription' });
  assert.equal(v.allow_backorder, false); assert.equal(v.backorder_eta, 'خلال 24 ساعة');
  assert.throws(() => S.ProductInput.parse({ name: 'x', slug: 'x', price_halalas: 100, product_type: 'code', backorder_eta: 'x'.repeat(41) }));
  assert.equal('allow_backorder' in S.ProductPatch.parse({ name: 'y' }), false);
});
test('addInventory: بعد الإضافة تُسلَّم الطلبات المنتظرة ويُبلَّغ أصحابها بالبريد', async () => {
  on('rpc/add_inventory_items', 'POST', () => Response.json(2));
  on('rpc/fulfill_waiting_orders', 'POST', () => Response.json([O1, O2]));
  on('/rest/v1/orders', 'GET', (c) => Response.json({ id: c.url.includes(O1) ? O1 : O2, user_id: UID, product_name: 'نتفلكس', total_halalas: 2900 }));
  on('/auth/v1/admin/users/' + UID, 'GET', () => Response.json({ id: UID, email: 'c@x.com' }));
  on('api.resend.com', 'POST', () => Response.json({ id: 'e' }));
  const r = await A.addInventory(ME, PID, ['A', 'B']);
  assert.deepEqual(r, { added: 2, skipped: 0, delivered: 2 });
  assert.deepEqual(calls.find((c) => c.url.includes('fulfill_waiting_orders'))!.body, { p_product: PID });
  const mails = calls.filter((c) => c.url.includes('resend'));
  assert.equal(mails.length, 2); assert.match(mails[0].body.subject, /تم تسليم طلبك/);
});
test('addInventory: لا شيء أُضيف (كله مكرر) → لا محاولة تسليم', async () => {
  on('rpc/add_inventory_items', 'POST', () => Response.json(0));
  assert.deepEqual(await A.addInventory(ME, PID, ['A']), { added: 0, skipped: 1, delivered: 0 });
  assert.equal(calls.filter((c) => c.url.includes('fulfill_waiting_orders')).length, 0);
});
test('notifyPayment: الطلب المنتظر → تنبيه «ينتظر التسليم» وبريد «استلمنا دفعتك» للعميل', async () => {
  Object.assign(process.env, { TELEGRAM_BOT_TOKEN: '1:a', TELEGRAM_CHAT_ID: '42' });
  on('/rest/v1/orders', 'GET', () => Response.json({ id: O1, user_id: UID, product_name: 'نتفلكس', total_halalas: 2900, fulfillment_status: 'pending', coupon_code: null }));
  on('/auth/v1/admin/users/' + UID, 'GET', () => Response.json({ id: UID, email: 'c@x.com' }));
  on('api.telegram.org', 'POST', () => Response.json({ ok: true }));
  on('api.resend.com', 'POST', () => Response.json({ id: 'e' }));
  await O.notifyPayment('ok', O1, 2900);
  assert.match(calls.find((c) => c.url.includes('telegram'))!.body.text, /ينتظر التسليم/);
  assert.match(calls.find((c) => c.url.includes('resend'))!.body.subject, /استلمنا دفعتك/);
  delete process.env.TELEGRAM_BOT_TOKEN; delete process.env.TELEGRAM_CHAT_ID;
});
