import { test, beforeEach, before } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

Object.assign(process.env, {
  NEXT_PUBLIC_SITE_URL: 'https://shop.example.com', NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'a'.repeat(30), SUPABASE_SERVICE_ROLE_KEY: 's'.repeat(30),
  MOYASAR_SECRET_KEY: 'sk_test_123456789', MOYASAR_PUBLISHABLE_KEY: 'pk_test_123456789', MOYASAR_WEBHOOK_SECRET: 'whsec_test_0123456789abcdef',
});
const P = '0b6e2a52-3f0e-4d5e-9d57-8a3f3a5f1c11', U = 'cccccccc-0000-0000-0000-000000000003';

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
const writes = () => calls.filter((c) => c.url.includes('/rest/v1/product_reviews') && ['POST', 'PATCH'].includes(c.method));

let R: typeof import('../src/lib/reviews'), A: typeof import('../src/lib/admin-actions'), HttpError: any;
before(async () => { R = await import('../src/lib/reviews'); A = await import('../src/lib/admin-actions'); ({ HttpError } = await import('../src/lib/http-error')); });

test('ReviewInput: نجوم 1-5 صحيحة فقط، وتعليق ≤ 500، ولا حقول زائدة', async () => {
  for (const body of [{ productId: P, rating: 0 }, { productId: P, rating: 6 }, { productId: P, rating: 4.5 }, { productId: P, rating: '5' }, { productId: P },
    { productId: 'x', rating: 5 }, { productId: P, rating: 5, comment: 'x'.repeat(501) }, { productId: P, rating: 5, user_id: U }, { productId: P, rating: 5, created_at: 'x' }, null])
    await assert.rejects(R.saveReview(sb(), body), JSON.stringify(body));
  assert.equal(calls.length, 0, 'لا اتصال بقاعدة البيانات عند مدخل غير صالح');
});
test('saveReview: تقييم موجود → تعديل النجوم والتعليق فقط، والتعليق الفارغ يصبح null', async () => {
  on('product_reviews', 'PATCH', () => Response.json([{ id: 'r1' }]));
  assert.deepEqual(await R.saveReview(sb(), { productId: P, rating: 3, comment: '   ' }), { created: false });
  const [w] = writes();
  assert.equal(w.method, 'PATCH');
  assert.deepEqual(w.body, { rating: 3, comment: null });
  assert.match(w.url, new RegExp(`product_id=eq\\.${P}`));
});
test('saveReview: لا يوجد تقييم → إنشاء بلا user_id (من auth.uid())', async () => {
  assert.deepEqual(await R.saveReview(sb(), { productId: P, rating: 5, comment: ' رائع ' }), { created: true });
  const ins = writes().find((c) => c.method === 'POST')!;
  assert.deepEqual(ins.body, { product_id: P, rating: 5, comment: 'رائع' });
});
test('saveReview: لم يشترِ المنتج (RLS 42501) → 403 برسالة عربية', async () => {
  on('product_reviews', 'POST', () => Response.json({ code: '42501', message: 'new row violates row-level security policy' }, { status: 403 }));
  await assert.rejects(R.saveReview(sb(), { productId: P, rating: 5 }), (e: any) => e instanceof HttpError && e.status === 403 && /اشتريتها/.test(e.message));
});
test('reviewState: يحق التقييم بطلب مدفوع فقط، ويعيد التقييم الحالي', async () => {
  on('order_items', 'GET', () => Response.json([{ id: 'i1' }]));
  on('product_reviews', 'GET', () => Response.json({ rating: 4, comment: null }));
  assert.deepEqual(await R.reviewState(sb(), U, P), { canReview: true, mine: { rating: 4, comment: null } });
  const q = calls.find((c) => c.url.includes('/rest/v1/order_items'))!;
  assert.match(q.url, /orders\.payment_status=eq\.paid/); assert.match(q.url, new RegExp(`orders\\.user_id=eq\\.${U}`));
  assert.match(q.url, new RegExp(`product_id=eq\\.${P}`)); assert.match(q.url, /orders!inner/);
});
test('deleteReview (أدمن): حذف فعلي + Audit بلا نص التعليق، وغير الموجود → 404 بلا Audit', async () => {
  on('product_reviews', 'DELETE', () => Response.json([{ product_id: P, rating: 1 }]));
  await A.deleteReview({ id: U }, 'r1');
  const a = calls.find((c) => c.url.includes('/rest/v1/audit_logs'))!;
  assert.equal(a.body.action, 'review.delete'); assert.deepEqual(a.body.meta, { product_id: P, rating: 1 });
  calls = []; routes = [];
  on('product_reviews', 'DELETE', () => Response.json([]));
  await assert.rejects(A.deleteReview({ id: U }, 'r2'), (e: any) => e.status === 404);
  assert.equal(calls.filter((c) => c.url.includes('audit_logs')).length, 0);
});
