import { test, beforeEach, before } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 's'.repeat(30) });
const ME = { id: 'aaaaaaaa-0000-0000-0000-000000000001' }, C = 'c1000000-0000-0000-0000-000000000001';
type Call = { method: string; url: string; body: any };
let calls: Call[] = []; let routes: ((c: Call) => Response | undefined)[] = [];
globalThis.fetch = (async (url: any, init: any) => {
  const c: Call = { method: init?.method ?? 'GET', url: decodeURIComponent(String(url)), body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined };
  calls.push(c);
  for (const r of routes) { const res = r(c); if (res) return res; }
  return Response.json([]);
}) as any;
beforeEach(() => { calls = []; routes = []; });
const on = (path: string, method: string, res: () => Response) => routes.push((c) => c.url.includes(`/rest/v1/${path}`) && c.method === method ? res() : undefined);
const audits = () => calls.filter((c) => c.url.includes('audit_logs')).map((c) => c.body);

let A: typeof import('../src/lib/admin-actions'), S: typeof import('../src/lib/schemas');
before(async () => { A = await import('../src/lib/admin-actions'); S = await import('../src/lib/schemas'); });

test('CategoryInput/Patch: صورة https فقط، معرّف صالح، ولا حقول زائدة', () => {
  assert.equal(S.CategoryInput.parse({ name: ' اشتراكات ', slug: 'subs' }).name, 'اشتراكات');
  assert.throws(() => S.CategoryInput.parse({ name: 'x', slug: 'Subs' }));
  assert.throws(() => S.CategoryInput.parse({ name: 'x', slug: 'subs', image_url: 'http://a.com/x.png' }));
  assert.throws(() => S.CategoryInput.parse({ name: '', slug: 'subs' }));
  for (const k of ['id', 'sort_order', 'deleted_at']) assert.throws(() => S.CategoryPatch.parse({ [k]: 1 }), k);
  assert.equal('is_active' in S.CategoryPatch.parse({ name: 'y' }), false, 'التعديل الجزئي لا يُظهر قسمًا مخفيًا');
});
test('createCategory: يُضاف في آخر الترتيب، والمعرّف المكرر → 409', async () => {
  on('categories', 'GET', () => Response.json([{ sort_order: 3 }]));
  on('categories', 'POST', () => Response.json({ id: C }, { status: 201 }));
  assert.equal(await A.createCategory(ME, S.CategoryInput.parse({ name: 'x', slug: 'x' })), C);
  assert.equal(calls.find((c) => c.method === 'POST' && c.url.includes('categories'))!.body.sort_order, 4);
  calls = []; routes = [];
  on('categories', 'POST', () => Response.json({ code: '23505', message: 'dup' }, { status: 409 }));
  await assert.rejects(A.createCategory(ME, S.CategoryInput.parse({ name: 'x', slug: 'x' })), (e: any) => e.status === 409);
});
test('deleteCategory: يحرّر المعرّف ويفك ارتباط المنتجات + Audit', async () => {
  on('categories', 'GET', () => Response.json({ slug: 'subs' }));
  await A.deleteCategory(ME, C);
  const upd = calls.find((c) => c.method === 'PATCH' && c.url.includes('/categories'))!;
  assert.equal(upd.body.slug, 'subs-deleted-c1000000'); assert.equal(upd.body.is_active, false); assert.ok(upd.body.deleted_at);
  const unlink = calls.find((c) => c.method === 'PATCH' && c.url.includes('/products'))!;
  assert.deepEqual(unlink.body, { category_id: null }); assert.match(unlink.url, new RegExp(`category_id=eq\\.${C}`));
  assert.equal(audits()[0].action, 'category.delete');
});
test('deleteCategory/updateCategory: غير الموجود → 404 بلا كتابة، والتعديل الفارغ → 400', async () => {
  on('categories', 'GET', () => Response.json(null));
  await assert.rejects(A.deleteCategory(ME, C), (e: any) => e.status === 404);
  await assert.rejects(A.updateCategory(ME, C, { name: 'y' }), (e: any) => e.status === 404);
  await assert.rejects(A.updateCategory(ME, C, {}), (e: any) => e.status === 400);
  assert.equal(calls.filter((c) => c.method !== 'GET').length, 0);
});
test('updateCategory: التحريك يعيد الترقيم بالترتيب الجديد', async () => {
  routes.push((c) => c.url.includes('/categories') && c.method === 'GET'
    ? Response.json(c.url.includes('id=eq.') ? { id: 'b' } : [{ id: 'a' }, { id: 'b' }, { id: 'c' }]) : undefined);
  await A.updateCategory(ME, 'b', { move: 'up' });
  assert.deepEqual(calls.filter((c) => c.method === 'PATCH').map((c) => [c.url.match(/id=eq\.(\w)/)![1], c.body.sort_order]), [['b', 1], ['a', 2], ['c', 3]]);
});
