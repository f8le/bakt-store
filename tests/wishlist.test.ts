import { test, beforeEach, before } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'a'.repeat(30) });
const A = '0b6e2a52-3f0e-4d5e-9d57-8a3f3a5f1c11', B = '1c7f3b63-4f1f-4e6f-8e68-9b4f4b6f2d22', C = '2d8f4c74-5a2a-4f7a-9f79-ac5a5c7a3e33';

type Call = { method: string; url: string; body: any; prefer: string };
let calls: Call[] = []; let routes: ((c: Call) => Response | undefined)[] = [];
globalThis.fetch = (async (url: any, init: any) => {
  const h = new Headers(init?.headers);
  const c: Call = { method: init?.method ?? 'GET', url: decodeURIComponent(String(url)), body: init?.body ? JSON.parse(init.body) : undefined, prefer: h.get('prefer') ?? '' };
  calls.push(c);
  for (const r of routes) { const res = r(c); if (res) return res; }
  return new Response(null, { status: 201 });
}) as any;
beforeEach(() => { calls = []; routes = []; });
const sb = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
const live = (ids: string[]) => routes.push((c) => c.url.includes('/rest/v1/storefront_products') ? Response.json(ids.map((id) => ({ id }))) : undefined);
const inserts = () => calls.filter((c) => c.url.includes('/rest/v1/wishlist_items') && c.method === 'POST');

let W: typeof import('../src/lib/wishlist'), HttpError: any;
before(async () => { W = await import('../src/lib/wishlist'); ({ HttpError } = await import('../src/lib/http-error')); });

test('WishlistAdd: يرفض الحقول الزائدة وأي معرّف غير UUID', async () => {
  for (const body of [{ productIds: [A], user_id: B }, { productIds: ['x'] }, { productIds: [] }, { productIds: Array(101).fill(A) }, { productId: A }, null, 'x'])
    await assert.rejects(W.addToWishlist(sb(), body), JSON.stringify(body));
  assert.equal(calls.length, 0, 'لا اتصال بقاعدة البيانات عند مدخل غير صالح');
});
test('addToWishlist: يرسل product_id فقط (بلا user_id) ويتجاهل المكرر وغير المعروض', async () => {
  live([A, B]);
  const r = await W.addToWishlist(sb(), { productIds: [A, A, B, C] });
  assert.equal(r.added, 2);
  const [ins] = inserts();
  assert.deepEqual(ins.body, [{ product_id: A }, { product_id: B }]);
  assert.match(ins.prefer, /resolution=ignore-duplicates/);
  assert.match(ins.url, /on_conflict=user_id,product_id/);
});
test('addToWishlist: كل المنتجات غير معروضة → لا إدراج', async () => {
  live([]);
  assert.deepEqual(await W.addToWishlist(sb(), { productIds: [C] }), { added: 0 });
  assert.equal(inserts().length, 0);
});
test('addToWishlist: المفضلة ممتلئة → 409 برسالة عربية', async () => {
  live([A]);
  routes.push((c) => c.url.includes('/rest/v1/wishlist_items') ? Response.json({ code: 'P0001', message: 'wishlist_full' }, { status: 400 }) : undefined);
  await assert.rejects(W.addToWishlist(sb(), { productIds: [A] }), (e: any) => e instanceof HttpError && e.status === 409);
});
test('removeFromWishlist: يحذف بالمنتج فقط (RLS يقيّد بالمستخدم) ويرفض المدخل غير الصالح', async () => {
  await W.removeFromWishlist(sb(), { productId: A });
  const del = calls.find((c) => c.method === 'DELETE')!;
  assert.match(del.url, new RegExp(`wishlist_items\\?product_id=eq\\.${A}$`));
  for (const body of [{ productId: 'x' }, { productId: A, user_id: B }, {}]) await assert.rejects(W.removeFromWishlist(sb(), body));
});
test('listWishlist: يعيد المعرّفات', async () => {
  routes.push((c) => c.url.includes('/rest/v1/wishlist_items') ? Response.json([{ product_id: B }, { product_id: A }]) : undefined);
  assert.deepEqual(await W.listWishlist(sb()), [B, A]);
});
