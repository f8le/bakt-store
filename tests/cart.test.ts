import { test, beforeEach, before } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

Object.assign(process.env, {
  NEXT_PUBLIC_SITE_URL: 'https://shop.example.com', NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'a'.repeat(30), SUPABASE_SERVICE_ROLE_KEY: 's'.repeat(30),
  MOYASAR_SECRET_KEY: 'sk_test_123456789', MOYASAR_PUBLISHABLE_KEY: 'pk_test_123456789', MOYASAR_WEBHOOK_SECRET: 'whsec_test_0123456789abcdef',
});
const A = '0b6e2a52-3f0e-4d5e-9d57-8a3f3a5f1c11', B = '1c7f3b63-4f1f-4e6f-8e68-9b4f4b6f2d22', ME = 'cccccccc-0000-0000-0000-000000000003';

type Call = { method: string; url: string; body: any };
let calls: Call[] = []; let routes: ((c: Call) => Response | undefined)[] = [];
globalThis.fetch = (async (url: any, init: any) => {
  const c: Call = { method: init?.method ?? 'GET', url: decodeURIComponent(String(url)), body: init?.body ? JSON.parse(init.body) : undefined };
  calls.push(c);
  for (const r of routes) { const res = r(c); if (res) return res; }
  return Response.json([]);
}) as any;
beforeEach(() => { calls = []; routes = []; });
const sb = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
const on = (path: string, method: string, res: () => Response) => routes.push((c) => c.url.includes(`/rest/v1/${path}`) && c.method === method ? res() : undefined);

let C: typeof import('../src/lib/cart'), Ad: typeof import('../src/lib/admin-actions'), S: typeof import('../src/lib/schemas'), HttpError: any;
let merge: typeof import('../src/lib/cart-lines')['mergeCarts'], cleanCart: typeof import('../src/lib/cart-lines')['cleanCart'];
before(async () => {
  C = await import('../src/lib/cart'); Ad = await import('../src/lib/admin-actions'); S = await import('../src/lib/schemas');
  ({ HttpError } = await import('../src/lib/http-error'));
  ({ mergeCarts: merge, cleanCart } = await import('../src/lib/cart-lines'));
});

test('quoteCart: يرسل المعرّف والكمية فقط لقاعدة البيانات، والكوبون بأحرف كبيرة', async () => {
  on('rpc/quote_cart', 'POST', () => Response.json({ lines: [], subtotal: 5000, discount: 1000, total: 4000, coupon: { code: 'SAVE10', error: null } }));
  const q = await C.quoteCart(ME, { items: [{ productId: A, quantity: 2 }], couponCode: 'save10' });
  assert.equal(q.total, 4000);
  const rpc = calls.find((c) => c.url.includes('rpc/quote_cart'))!;
  assert.deepEqual(rpc.body, { p_user_id: ME, p_items: [{ product_id: A, qty: 2 }], p_coupon: 'SAVE10' });
});
test('quoteCart: خطأ الكوبون يُترجم لرسالة عربية', async () => {
  on('rpc/quote_cart', 'POST', () => Response.json({ lines: [], subtotal: 5000, discount: 0, total: 5000, coupon: { code: 'X', error: 'coupon_expired' } }));
  assert.equal((await C.quoteCart(ME, { items: [{ productId: A }], couponCode: 'OLDONE' })).coupon?.message, 'انتهت صلاحية الكوبون');
});
test('cartError: أخطاء قاعدة البيانات → رسالة عربية وحالة مناسبة، وغير المعروف يُعاد كما هو (500)', () => {
  const cases: [string, number][] = [['invalid_cart: quantity check', 400], ['out_of_stock', 409], ['product_unavailable', 404], ['coupon_used_up', 400], ['below_minimum', 400]];
  for (const [m, st] of cases) assert.throws(() => C.cartError({ message: m }), (e: any) => e instanceof HttpError && e.status === st && !/[a-z_]{6,}/.test(e.message), m);
  assert.throws(() => C.cartError({ message: 'connection reset' }), (e: any) => !(e instanceof HttpError));
});
test('putCart: يُسقط المنتجات غير المعروضة، ويحذف ثم يُدرج بلا user_id', async () => {
  on('storefront_products', 'GET', () => Response.json([{ id: A }]));
  const r = await C.putCart(sb(), { items: [{ productId: A, quantity: 2 }, { productId: B, quantity: 1 }] });
  assert.deepEqual(r.items, [{ productId: A, quantity: 2 }]);
  const del = calls.findIndex((c) => c.url.includes('/rest/v1/cart_items') && c.method === 'DELETE');
  const ins = calls.findIndex((c) => c.url.includes('/rest/v1/cart_items') && c.method === 'POST');
  assert.ok(del >= 0 && ins > del, 'حذف ثم إدراج');
  assert.deepEqual(calls[ins].body, [{ product_id: A, quantity: 2 }]);
});
test('putCart: سلة فارغة تحذف فقط، والمدخل غير الصالح لا يمس قاعدة البيانات', async () => {
  await C.putCart(sb(), { items: [] });
  assert.equal(calls.filter((c) => c.method === 'POST').length, 0);
  calls = [];
  for (const body of [{ items: [{ productId: A, quantity: 9 }] }, { items: [{ productId: A }, { productId: A }] }, { items: [{ productId: A, price: 1 }] }, { user_id: ME, items: [] }, null])
    await assert.rejects(C.putCart(sb(), body), JSON.stringify(body));
  assert.equal(calls.length, 0);
});
test('mergeCarts: يجمع الكميات حتى 5 ويحد السلة بـ 10 منتجات', () => {
  const id = (i: number) => `0b6e2a52-3f0e-4d5e-9d57-${String(i).padStart(12, '0')}`;
  assert.deepEqual(merge([{ productId: A, quantity: 4 }], [{ productId: A, quantity: 3 }, { productId: B, quantity: 1 }]),
    [{ productId: A, quantity: 5 }, { productId: B, quantity: 1 }]);
  assert.equal(merge(Array.from({ length: 8 }, (_, i) => ({ productId: id(i), quantity: 1 })), Array.from({ length: 8 }, (_, i) => ({ productId: id(i + 20), quantity: 1 }))).length, 10);
});

test('cleanCart: يرفض البيانات المعطوبة من localStorage', () => {
  assert.deepEqual(cleanCart('x'), []);
  assert.deepEqual(cleanCart([{ productId: 'x', quantity: 1 }, { productId: A, quantity: 0 }, { productId: A, quantity: '2' }, { productId: A, quantity: 3 }, null, { productId: B, quantity: 99 }]),
    [{ productId: A, quantity: 2 }, { productId: B, quantity: 5 }]);
});

// ===== الكوبونات (الإدارة) =====
const coupon = { code: 'save10', amount_halalas: 1000 };
test('CouponInput: يرفض المبالغ والأكواد غير الصالحة والحقول الزائدة', () => {
  assert.equal(S.CouponInput.parse(coupon).code, 'SAVE10');
  for (const v of [0, 99, 1.5, -100, '1000', 10_000_001]) assert.throws(() => S.CouponInput.parse({ ...coupon, amount_halalas: v }), String(v));
  for (const v of ['ab', 'a b', "x'--", 'كود']) assert.throws(() => S.CouponInput.parse({ ...coupon, code: v }), v);
  for (const k of ['id', 'is_active', 'created_by', 'applies_to_all', 'percent']) assert.throws(() => S.CouponInput.parse({ ...coupon, [k]: true }), k);
  assert.throws(() => S.CouponInput.parse({ ...coupon, expires_at: 'tomorrow' }));
  assert.throws(() => S.CouponInput.parse({ ...coupon, max_uses: 0 }));
});
test('createCoupon: كوبون عام → applies_to_all ومُنشئه وAudit', async () => {
  on('coupons', 'POST', () => Response.json({ id: 'c1' }, { status: 201 }));
  await Ad.createCoupon({ id: ME }, S.CouponInput.parse(coupon));
  const ins = calls.find((c) => c.url.includes('/rest/v1/coupons') && c.method === 'POST')!;
  assert.equal(ins.body.applies_to_all, true); assert.equal(ins.body.created_by, ME); assert.equal(ins.body.code, 'SAVE10');
  assert.equal(calls.find((c) => c.url.includes('audit_logs'))!.body.action, 'coupon.create');
});
test('createCoupon: منتجات محددة تُربط، وفشل الربط يحذف الكوبون (لا يبقى عامًا بالخطأ)', async () => {
  on('products', 'GET', () => Response.json([{ id: A }]));
  on('coupons', 'POST', () => Response.json({ id: 'c2' }, { status: 201 }));
  on('coupon_products', 'POST', () => Response.json({ code: '23503', message: 'fk' }, { status: 409 }));
  await assert.rejects(Ad.createCoupon({ id: ME }, S.CouponInput.parse({ ...coupon, product_ids: [A] })));
  assert.equal(calls.find((c) => c.url.includes('/rest/v1/coupons') && c.method === 'POST')!.body.applies_to_all, false);
  assert.ok(calls.some((c) => c.url.includes('/rest/v1/coupons?id=eq.c2') && c.method === 'DELETE'), 'تراجع');
  assert.equal(calls.filter((c) => c.url.includes('audit_logs')).length, 0);
});
test('createCoupon: منتج غير موجود → 400 بلا إنشاء، والكود المكرر → 409', async () => {
  on('products', 'GET', () => Response.json([]));
  await assert.rejects(Ad.createCoupon({ id: ME }, S.CouponInput.parse({ ...coupon, product_ids: [A] })), (e: any) => e.status === 400);
  assert.equal(calls.filter((c) => c.url.includes('/rest/v1/coupons')).length, 0);
  calls = []; routes = [];
  on('coupons', 'POST', () => Response.json({ code: '23505', message: 'dup' }, { status: 409 }));
  await assert.rejects(Ad.createCoupon({ id: ME }, S.CouponInput.parse(coupon)), (e: any) => e.status === 409);
});
test('deleteCoupon: المستخدم في طلبات لا يُحذف (409)، وغير المستخدم يُحذف مع Audit', async () => {
  routes.push((c) => c.url.includes('/rest/v1/orders') ? new Response(null, { status: 200, headers: { 'content-range': '0-0/3' } }) : undefined);
  await assert.rejects(Ad.deleteCoupon({ id: ME }, 'c1'), (e: any) => e.status === 409);
  assert.equal(calls.filter((c) => c.method === 'DELETE').length, 0);
  calls = []; routes = [];
  routes.push((c) => c.url.includes('/rest/v1/orders') ? new Response(null, { status: 200, headers: { 'content-range': '*/0' } }) : undefined);
  on('coupons', 'DELETE', () => Response.json([{ code: 'SAVE10' }]));
  await Ad.deleteCoupon({ id: ME }, 'c1');
  assert.equal(calls.find((c) => c.url.includes('audit_logs'))!.body.action, 'coupon.delete');
});
