import { test, beforeEach, before } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 's'.repeat(30) });
const ME = { id: 'cccccccc-0000-0000-0000-000000000003' };
type Call = { method: string; url: string; body: any };
let calls: Call[] = []; let routes: ((c: Call) => Response | undefined)[] = [];
globalThis.fetch = (async (url: any, init: any) => {
  const c: Call = { method: init?.method ?? 'GET', url: decodeURIComponent(String(url)), body: typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body };
  calls.push(c);
  for (const r of routes) { const res = r(c); if (res) return res; }
  return Response.json([]);
}) as any;
beforeEach(() => { calls = []; routes = []; });
const on = (path: string, method: string, res: () => Response) => routes.push((c) => c.url.includes(`/rest/v1/${path}`) && c.method === method ? res() : undefined);

let A: typeof import('../src/lib/admin-actions'), S: typeof import('../src/lib/schemas'), U: typeof import('../src/lib/uploads');
before(async () => { A = await import('../src/lib/admin-actions'); S = await import('../src/lib/schemas'); U = await import('../src/lib/uploads'); });

test('SlideInput: روابط الزر الآمنة فقط، والفارغ يصبح null', () => {
  for (const ok of ['/products', '/products/netflix-1m', 'https://wa.me/966557580122']) assert.equal(S.SlideInput.parse({ title: 't', button_link: ok }).button_link, ok);
  for (const bad of ['javascript:alert(1)', '//evil.com', 'http://evil.com', 'evil.com', '/a b', 'data:text/html,x']) assert.throws(() => S.SlideInput.parse({ title: 't', button_link: bad }), bad);
  const r = S.SlideInput.parse({ title: ' عرض ', subtitle: '  ', badge: '', button_link: '' });
  assert.deepEqual([r.title, r.subtitle, r.badge, r.button_link], ['عرض', null, null, null]);
  assert.throws(() => S.SlideInput.parse({ title: '' }));
  assert.throws(() => S.SlideInput.parse({ title: 't', image_url: 'http://a.com/x.png' }));
  for (const k of ['id', 'sort_order', 'created_at']) assert.throws(() => S.SlideInput.parse({ title: 't', [k]: 1 }), k);
});
test('createSlide: تُضاف في آخر الترتيب + Audit', async () => {
  on('banner_slides', 'GET', () => Response.json([{ sort_order: 4 }]));
  on('banner_slides', 'POST', () => Response.json({ id: 's1' }, { status: 201 }));
  await A.createSlide(ME, S.SlideInput.parse({ title: 'عرض' }));
  assert.equal(calls.find((c) => c.method === 'POST' && c.url.includes('banner_slides'))!.body.sort_order, 5);
  assert.equal(calls.find((c) => c.url.includes('audit_logs'))!.body.action, 'banner.create');
});
test('updateSlide: التحريك يعيد ترقيم الشرائح بالترتيب الجديد', async () => {
  on('banner_slides', 'GET', () => Response.json([{ id: 'a', sort_order: 1 }, { id: 'b', sort_order: 1 }, { id: 'c', sort_order: 3 }]));
  await A.updateSlide(ME, 'c', { move: 'up' });
  const ups = calls.filter((c) => c.method === 'PATCH').map((c) => [c.url.match(/id=eq\.(\w)/)![1], c.body.sort_order]);
  assert.deepEqual(ups, [['a', 1], ['c', 2], ['b', 3]]);
});
test('updateSlide/deleteSlide: غير الموجودة → 404، والتعديل الفارغ → 400', async () => {
  await assert.rejects(A.updateSlide(ME, 'x', {}), (e: any) => e.status === 400);
  on('banner_slides', 'PATCH', () => Response.json([]));
  await assert.rejects(A.updateSlide(ME, 'x', { title: 'y' }), (e: any) => e.status === 404);
  on('banner_slides', 'DELETE', () => Response.json([]));
  await assert.rejects(A.deleteSlide(ME, 'x'), (e: any) => e.status === 404);
  assert.equal(calls.filter((c) => c.url.includes('audit_logs')).length, 0);
});
test('رفع صورة البانر: في مجلد banners باسم عشوائي', async () => {
  routes.push((c) => c.url.includes('/storage/v1/object/') ? Response.json({ Key: 'k' }) : undefined);
  const url = await U.uploadProductImage(ME, new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new Array(32).fill(0)]) as BlobPart]), 'banners');
  assert.match(url, /\/product-images\/banners\/[0-9a-f-]{36}\.jpg$/);
});

test('SlideInput: الموضع والمحاذاة وإظهار النص بقيم افتراضية آمنة', () => {
  const v = S.SlideInput.parse({ title: 't' });
  assert.deepEqual([v.placement, v.text_align, v.show_text], ['hero', 'center', true]);
  const s = S.SlideInput.parse({ title: 't', placement: 'section', after_category_id: '0b6e2a52-3f0e-4d5e-9d57-8a3f3a5f1c11', show_text: false });
  assert.equal(s.placement, 'section'); assert.equal(s.show_text, false);
  for (const bad of [{ placement: 'footer' }, { text_align: 'left' }, { after_category_id: 'x' }]) assert.throws(() => S.SlideInput.parse({ title: 't', ...bad }), JSON.stringify(bad));
});
test('createSlide: الترتيب داخل نفس الموضع فقط', async () => {
  on('banner_slides', 'GET', () => Response.json([{ sort_order: 2 }]));
  on('banner_slides', 'POST', () => Response.json({ id: 's2' }, { status: 201 }));
  await A.createSlide(ME, S.SlideInput.parse({ title: 'x', placement: 'section' }));
  assert.match(calls.find((c) => c.method === 'GET' && c.url.includes('banner_slides'))!.url, /placement=eq\.section/);
});
