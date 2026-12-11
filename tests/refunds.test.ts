import { test, beforeEach, before } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, {
  NEXT_PUBLIC_SITE_URL: 'https://shop.example.com', NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'a'.repeat(30), SUPABASE_SERVICE_ROLE_KEY: 's'.repeat(30),
  MOYASAR_SECRET_KEY: 'sk_test_123456789', MOYASAR_PUBLISHABLE_KEY: 'pk_test_123456789', MOYASAR_WEBHOOK_SECRET: 'whsec_test_0123456789abcdef',
});
const ME = { id: 'aaaaaaaa-0000-0000-0000-000000000001' }, O = '0e000000-0000-0000-0000-000000000001', U = 'bbbbbbbb-0000-0000-0000-000000000002';
type Call = { method: string; url: string; body: any };
let calls: Call[] = []; let routes: ((c: Call) => Response | undefined)[] = [];
globalThis.fetch = (async (url: any, init: any) => {
  const c: Call = { method: init?.method ?? 'GET', url: decodeURIComponent(String(url)), body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined };
  calls.push(c);
  for (const r of routes) { const res = r(c); if (res) return res; }
  return Response.json([]);
}) as any;
beforeEach(() => { calls = []; routes = []; delete process.env.RESEND_API_KEY; delete process.env.EMAIL_FROM; });
const on = (part: string, method: string, res: (c: Call) => Response) => routes.push((c) => c.url.includes(part) && c.method === method ? res(c) : undefined);
let order: Record<string, unknown>;
const orderRoute = () => on('/rest/v1/orders', 'GET', () => Response.json(order));
const refundCalls = () => calls.filter((c) => c.url.includes('api.moyasar.com') && c.url.endsWith('/refund'));
const marked = () => calls.find((c) => c.url.includes('rpc/mark_order_refunded'));

let A: typeof import('../src/lib/admin-actions'), CN: typeof import('../src/lib/customer-notify'), E: typeof import('../src/lib/email');
before(async () => { A = await import('../src/lib/admin-actions'); CN = await import('../src/lib/customer-notify'); E = await import('../src/lib/email'); });

// ===== الاسترداد =====
test('refundOrder: يسترد المبلغ الكامل لدى Moyasar بالمفتاح السري ثم يحدّث الطلب', async () => {
  order = { id: O, payment_status: 'paid', fulfillment_status: 'fulfilled', payment_reference: 'pay_1', total_halalas: 4500 }; orderRoute();
  on('api.moyasar.com', 'POST', () => Response.json({ status: 'refunded', refunded: 4500 }));
  on('rpc/mark_order_refunded', 'POST', () => Response.json('ok'));
  await A.refundOrder(ME, O);
  const r = refundCalls()[0];
  assert.match(r.url, /\/v1\/payments\/pay_1\/refund$/); assert.deepEqual(r.body, { amount: 4500 });
  assert.deepEqual(marked()!.body, { p_order: O, p_actor: ME.id, p_payment_id: 'pay_1', p_amount: 4500 });
});
test('refundOrder: مسترد مسبقًا أو غير مدفوع → رفض بلا اتصال ببوابة الدفع', async () => {
  order = { id: O, payment_status: 'refunded', payment_reference: 'pay_1', total_halalas: 1 }; orderRoute();
  await assert.rejects(A.refundOrder(ME, O), (e: any) => e.status === 409);
  routes = []; order = { id: O, payment_status: 'pending', payment_reference: null, total_halalas: 1 }; orderRoute();
  await assert.rejects(A.refundOrder(ME, O), (e: any) => e.status === 400);
  assert.equal(refundCalls().length, 0);
});
test('refundOrder: رفض البوابة → 502 برسالتها، ولا يتغير الطلب', async () => {
  order = { id: O, payment_status: 'paid', payment_reference: 'pay_1', total_halalas: 4500 }; orderRoute();
  on('api.moyasar.com', 'POST', () => Response.json({ message: 'Insufficient balance' }, { status: 400 }));
  on('api.moyasar.com/v1/payments/pay_1', 'GET', () => Response.json({ id: 'pay_1', status: 'paid', amount: 4500, currency: 'SAR' }));
  await assert.rejects(A.refundOrder(ME, O), (e: any) => e.status === 502 && /Insufficient balance/.test(e.message));
  assert.equal(marked(), undefined);
});
test('refundOrder: نجح عند البوابة سابقًا وفشل التحديث → الضغطة الثانية تكمل التحديث بلا استرداد مزدوج', async () => {
  order = { id: O, payment_status: 'paid', payment_reference: 'pay_1', total_halalas: 4500 }; orderRoute();
  on('api.moyasar.com', 'POST', () => Response.json({ message: 'Payment already refunded' }, { status: 400 }));
  on('api.moyasar.com/v1/payments/pay_1', 'GET', () => Response.json({ id: 'pay_1', status: 'refunded', amount: 4500, currency: 'SAR' }));
  on('rpc/mark_order_refunded', 'POST', () => Response.json('ok'));
  await A.refundOrder(ME, O);
  assert.ok(marked());
});
test('refundOrder: فشل تحديث قاعدة البيانات بعد الاسترداد → رسالة توضح أن المال أُعيد', async () => {
  order = { id: O, payment_status: 'paid', payment_reference: 'pay_1', total_halalas: 4500 }; orderRoute();
  on('api.moyasar.com', 'POST', () => Response.json({ status: 'refunded', refunded: 4500 }));
  on('rpc/mark_order_refunded', 'POST', () => Response.json({ message: 'boom' }, { status: 500 }));
  await assert.rejects(A.refundOrder(ME, O), (e: any) => e.status === 500 && /تم الاسترداد لدى بوابة الدفع/.test(e.message));
});

// ===== إعادة التسليم =====
test('retryFulfillment: يستدعي fulfill_order ويعيد الحالة الجديدة + Audit', async () => {
  let n = 0;
  on('/rest/v1/orders', 'GET', () => Response.json({ id: O, payment_status: 'paid', fulfillment_status: n++ === 0 ? 'failed' : 'fulfilled', payment_reference: 'p', total_halalas: 1 }));
  assert.equal(await A.retryFulfillment(ME, O), 'fulfilled');
  assert.deepEqual(calls.find((c) => c.url.includes('rpc/fulfill_order'))!.body, { p_order_id: O });
  assert.deepEqual(calls.find((c) => c.url.includes('audit_logs'))!.body.meta, { result: 'fulfilled' });
});
test('retryFulfillment: غير مدفوع أو مُسلَّم → رفض بلا تسليم', async () => {
  order = { id: O, payment_status: 'pending', fulfillment_status: 'pending' }; orderRoute();
  await assert.rejects(A.retryFulfillment(ME, O), (e: any) => e.status === 400);
  routes = []; order = { id: O, payment_status: 'paid', fulfillment_status: 'fulfilled' }; orderRoute();
  await assert.rejects(A.retryFulfillment(ME, O), (e: any) => e.status === 409);
  assert.equal(calls.filter((c) => c.url.includes('fulfill_order')).length, 0);
});

// ===== البريد =====
test('sendEmail: بلا إعداد لا يرسل، ومع الإعداد يرسل عبر Resend', async () => {
  assert.equal(await E.sendEmail('a@b.c', 's', 'h'), false); assert.equal(calls.length, 0);
  Object.assign(process.env, { RESEND_API_KEY: 're_x', EMAIL_FROM: 'بكت <orders@bakt.sa>' });
  on('api.resend.com', 'POST', () => Response.json({ id: 'e1' }));
  assert.equal(await E.sendEmail('a@b.c', 'موضوع', '<p>x</p>'), true);
  assert.deepEqual(calls[0].body, { from: 'بكت <orders@bakt.sa>', to: ['a@b.c'], subject: 'موضوع', html: '<p>x</p>' });
});
test('renderEmail: يهرّب اسم المنتج ويضع رابط الموقع، ولا يحوي أكواد', () => {
  const html = CN.renderEmail('delivered', { id: O, product_name: '<img src=x onerror=alert(1)>', total_halalas: 4500 }, 'support@x');
  assert.doesNotMatch(html, /<img src=x/); assert.match(html, /&lt;img/);
  assert.match(html, /https:\/\/shop\.example\.com\/account\/products/);
  assert.match(html, /dir="rtl"/);
});
test('notifyCustomer: يرسل لبريد صاحب الطلب ولا يرمي عند الأخطاء', async () => {
  Object.assign(process.env, { RESEND_API_KEY: 're_x', EMAIL_FROM: 'x <o@bakt.sa>' });
  on('/rest/v1/orders', 'GET', () => Response.json({ id: O, user_id: U, product_name: 'نتفلكس', total_halalas: 2900 }));
  on(`/auth/v1/admin/users/${U}`, 'GET', () => Response.json({ id: U, email: 'cust@example.com' }));
  on('/rest/v1/store_settings', 'GET', () => Response.json({ whatsapp: '966500000000', support_email: 's@x.co', tagline: null }));
  on('api.resend.com', 'POST', () => Response.json({ id: 'e' }));
  await CN.notifyCustomer(O, 'refunded');
  const sent = calls.find((c) => c.url.includes('resend'))!;
  assert.deepEqual(sent.body.to, ['cust@example.com']); assert.match(sent.body.subject, /استرداد/);
  routes = []; routes.push(() => { throw new Error('db down'); });
  await CN.notifyCustomer(O, 'delivered');                     // لا يرمي
});
