import { test, beforeEach, before } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import * as St from '../src/lib/staff';
import { AVATARS, isAvatar } from '../src/lib/avatars';

Object.assign(process.env, {
  NEXT_PUBLIC_SITE_URL: 'https://shop.example.com', NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'a'.repeat(30), SUPABASE_SERVICE_ROLE_KEY: 's'.repeat(30),
});
const ME = { id: 'aaaaaaaa-0000-0000-0000-000000000001' }, U = 'bbbbbbbb-0000-0000-0000-000000000002';
let calls: { method: string; url: string; body: any }[] = []; let reply: (u: string, m: string) => Response | undefined = () => undefined;
globalThis.fetch = (async (url: any, init: any) => {
  const c = { method: init?.method ?? 'GET', url: decodeURIComponent(String(url)), body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined };
  calls.push(c); return reply(c.url, c.method) ?? Response.json([]);
}) as any;
beforeEach(() => { calls = []; reply = () => undefined; });
let A: typeof import('../src/lib/admin-actions'), S: typeof import('../src/lib/schemas'), M: any, NR: any;
before(async () => { A = await import('../src/lib/admin-actions'); S = await import('../src/lib/schemas'); M = (await import('../src/middleware')).middleware; NR = (await import('next/server')).NextRequest; });

// ===== القفل: كل مسار وصفحة إدارة. أي ملف جديد غير مذكور هنا يُفشل الاختبار =====
test('كل مسار API يتحقق من الصلاحية الصحيحة', () => {
  const want: Record<string, string> = { products: 'products', categories: 'products', inventory: 'inventory', coupons: 'coupons', banners: 'banner', reviews: 'reviews', customers: 'customers' };
  const files = globSync('src/app/api/admin/**/route.ts');
  assert.ok(files.length >= 19);
  for (const f of files) {
    const s = readFileSync(f, 'utf8'), area = f.split('/')[4];
    const handlers = s.match(/export const (GET|POST|PATCH|PUT|DELETE)/g)!.length;
    const perm = f.includes('orders') ? (f.includes('refund') ? null : 'orders') : area === 'uploads' ? 'UPLOAD' : want[area] ?? null;
    const guard = perm === null ? 'requireAdmin()' : perm === 'UPLOAD' ? "requirePerm('products', 'banner')" : `requirePerm('${perm}')`;
    assert.equal(s.split(guard).length - 1, handlers, `${f}: ${guard}`);
    if (perm === null) assert.ok(!s.includes('requirePerm'), f);
  }
});
test('كل صفحة إدارة تتحقق من الصلاحية الصحيحة', () => {
  const want: Record<string, string> = { products: 'products', categories: 'products', inventory: 'inventory', coupons: 'coupons', banner: 'banner', reviews: 'reviews', customers: 'customers', orders: 'orders' };
  for (const f of globSync('src/app/admin/**/page.tsx')) {
    const s = readFileSync(f, 'utf8'), area = f.split('/')[3];
    if (area === 'page.tsx') { assert.ok(s.includes('requirePanelPage(') && s.indexOf('if (!me.owner)') < s.indexOf('getStats()'), f); continue; }
    const p = want[area];
    assert.match(s, p ? new RegExp(`await requireAdminPage\\([^)]*, '${p}'\\)`) : /await requireAdminPage\([^,)]*\)/, f);
  }
});
test('دوال بيانات المالك لا تُفتح بصلاحية موظف', () => {
  const s = readFileSync('src/lib/admin-data.ts', 'utf8');
  for (const fn of ['getStats', 'getSalesDaily', 'getRecentOrders', 'listAudit', 'getSettingsAdmin', 'listStaff', 'getStaffMember'])
    assert.match(s, new RegExp(`function ${fn}\\([^\\n]*\\n  await requireAdmin\\(\\)`), fn);
});

test('StaffAdd/StaffPatch: صلاحيات معروفة فقط، ولا حقول زائدة', () => {
  assert.deepEqual(S.StaffAdd.parse({ email: ' A@B.co ', permissions: ['orders', 'orders'] }), { email: 'a@b.co', permissions: ['orders'] });
  for (const bad of [{ permissions: ['settings'] }, { permissions: ['admin'] }, {}, { role: 'admin' }, { ref_code: 'أحمد' }, { ref_code: 'a' }, { user_id: U, is_active: true }]) assert.equal(S.StaffPatch.safeParse(bad).success, false, JSON.stringify(bad));
  assert.equal(S.StaffPatch.parse({ ref_code: ' Ahmed ' }).ref_code, 'ahmed');
});
test('addStaff: رسالة واضحة لكل حالة، وتسجيل في السجل', async () => {
  for (const [m, st] of [['user_not_found', 404], ['is_admin', 409], ['is_banned', 409], ['already_staff', 409]] as const) {
    reply = (u) => (u.includes('rpc/staff_add') ? Response.json({ code: 'P0001', message: m }, { status: 400 }) : undefined);
    await assert.rejects(A.addStaff(ME, { email: 'a@b.co', permissions: [] }), (e: any) => e.status === st && /[ء-ي]/.test(e.message));
  }
  assert.ok(!calls.some((c) => c.url.includes('audit_logs')));
  reply = (u) => (u.includes('rpc/staff_add') ? Response.json(U) : undefined);
  assert.equal(await A.addStaff(ME, { email: 'a@b.co', permissions: ['orders'] }), U);
  assert.equal(calls.find((c) => c.url.includes('audit_logs'))!.body.action, 'staff.add');
});
test('updateStaff: كوبون غير موجود، رابط مكرر، موظف غير موجود', async () => {
  reply = (u, m) => (u.includes('/coupons') ? Response.json([]) : undefined);
  await assert.rejects(A.updateStaff(ME, U, { coupon_id: U }), (e: any) => e.status === 404);
  reply = (u, m) => (m === 'PATCH' ? Response.json({ code: '23505' }, { status: 409 }) : undefined);
  await assert.rejects(A.updateStaff(ME, U, { ref_code: 'ali' }), (e: any) => e.status === 409);
  reply = () => undefined;
  await assert.rejects(A.updateStaff(ME, U, { is_active: false }), (e: any) => e.status === 404);
});

test('رابط الموظف: يحفظ الكود الصالح فقط، وليس لمسارات API', async () => {
  const get = async (p: string) => (await M(new NR('https://shop.example.com' + p))).cookies.get('bakt_ref');
  const c = await get('/products?ref=Ahmed');
  assert.equal(c.value, 'ahmed'); assert.equal(c.httpOnly, true); assert.equal(c.maxAge, 30 * 86400);
  for (const p of ['/', '/?ref=', '/?ref=a', '/?ref=<script>', '/?ref=' + 'x'.repeat(21), '/api/products/search-index?ref=ahmed']) assert.equal(await get(p), undefined, p);
});

const row = (o: Partial<St.StaffRow>) => ({ is_active: true, seconds: 0, actions: 0, orders: 0, revenue: 0, ...o }) as St.StaffRow;
test('الحالة والترتيب والوقت', () => {
  assert.equal(St.workState(row({ actions: 1 })), 'working'); assert.equal(St.workState(row({ orders: 1 })), 'working');
  assert.equal(St.workState(row({ seconds: 60 })), 'browsing'); assert.equal(St.workState(row({})), 'absent');
  const a = row({ ref_code: 'a', seconds: 10, revenue: 5 }), b = row({ ref_code: 'b', seconds: 5, revenue: 9 }), c = row({ ref_code: 'c', seconds: 99, revenue: 99, is_active: false });
  assert.deepEqual(St.rankStaff([c, b, a], 'time').map((x) => x.ref_code), ['a', 'b', 'c']);
  assert.deepEqual(St.rankStaff([a, c, b], 'sales').map((x) => x.ref_code), ['b', 'a', 'c']);
  assert.deepEqual([0, 30, 60, 3600, 5400].map(St.duration), ['0 د', 'أقل من دقيقة', '1 د', '1 س', '1 س 30 د']);
  const now = Date.parse('2026-12-26T12:00:00Z'), ago = (m: number) => new Date(now - m * 6e4).toISOString();
  assert.deepEqual([null, ago(1), ago(5), ago(180), ago(1500), ago(4320)].map((x) => St.lastSeen(x, now)), ['ما دخل بعد', 'متصل الآن', 'قبل 5 د', 'قبل 3 س', 'أمس', 'قبل 3 يوم']);
});
test('كل عملية مسجلة لها وصف عربي', () => {
  const src = globSync('src/lib/*.ts').map((f) => readFileSync(f, 'utf8')).join('\n');
  for (const [, a] of src.matchAll(/audit\(me\.id, '([a-z]+\.[a-z_]+)'/g)) if (!/^(staff|settings|user\.role)/.test(a)) assert.match(St.describeLog({ action: a, entity: null, meta: null }), /[ء-ي]/, a);
  assert.equal(St.describeLog({ action: 'product.price_change', entity: 'product', meta: { from: 2900, to: 2550 } }), 'غيّر السعر من 29 ر.س إلى 25.5 ر.س');
});
test('الصور مطابقة لقيد القاعدة', () => {
  const re = new RegExp(readFileSync('supabase/migrations/017_staff.sql', 'utf8').match(/avatar ~ '([^']+)'/)![1]);
  assert.equal(Object.keys(AVATARS).length, 12); for (const k of Object.keys(AVATARS)) assert.match(k, re);
  assert.ok(!re.test('cat-13') && !re.test('cat-0') && !isAvatar('toString') && !isAvatar(null));
  const perms = readFileSync('supabase/migrations/017_staff.sql', 'utf8').match(/permissions <@ array\[([^\]]+)\]/)![1].replace(/'/g, '').split(',');
  assert.deepEqual(perms, [...St.PERMS]);
});
