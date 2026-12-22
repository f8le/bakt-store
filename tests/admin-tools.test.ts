import { test, beforeEach, before } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, {
  NEXT_PUBLIC_SITE_URL: 'https://shop.example.com', NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'a'.repeat(30), SUPABASE_SERVICE_ROLE_KEY: 's'.repeat(30),
});
const ME = { id: 'aaaaaaaa-0000-0000-0000-000000000001' }, U = 'bbbbbbbb-0000-0000-0000-000000000002';
type Call = { method: string; url: string; body: any };
let calls: Call[] = []; let routes: ((c: Call) => Response | undefined)[] = [];
globalThis.fetch = (async (url: any, init: any) => {
  const c: Call = { method: init?.method ?? 'GET', url: decodeURIComponent(String(url)), body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined };
  calls.push(c);
  for (const r of routes) { const res = r(c); if (res) return res; }
  return Response.json([]);
}) as any;
beforeEach(() => { calls = []; routes = []; delete process.env.TELEGRAM_BOT_TOKEN; delete process.env.TELEGRAM_CHAT_ID; });
const on = (path: string, method: string, res: () => Response) => routes.push((c) => c.url.includes(path) && c.method === method ? res() : undefined);
const profile = (p: object) => on('/rest/v1/profiles', 'GET', () => Response.json(p));
const audits = () => calls.filter((c) => c.url.includes('audit_logs')).map((c) => c.body);

let A: typeof import('../src/lib/admin-actions'), S: typeof import('../src/lib/schemas'), N: typeof import('../src/lib/notify'),
  O: typeof import('../src/lib/order-notify'), C: typeof import('../src/lib/cart');
before(async () => {
  A = await import('../src/lib/admin-actions'); S = await import('../src/lib/schemas'); N = await import('../src/lib/notify');
  O = await import('../src/lib/order-notify'); C = await import('../src/lib/cart');
});

// ===== العملاء والمشرفون =====
test('updateCustomer: لا يحظر الأدمن نفسه ولا يغيّر صلاحيته', async () => {
  await assert.rejects(A.updateCustomer(ME, ME.id, { is_banned: true }), (e: any) => e.status === 400);
  await assert.rejects(A.updateCustomer(ME, ME.id, { role: 'customer' }), (e: any) => e.status === 400);
  assert.equal(calls.length, 0);
});
test('updateCustomer: الترقية عبر set_user_role + Audit بالدور القديم والجديد', async () => {
  profile({ role: 'customer', is_banned: false });
  await A.updateCustomer(ME, U, { role: 'admin' });
  assert.deepEqual(calls.find((c) => c.url.includes('rpc/set_user_role'))!.body, { p_user: U, p_role: 'admin' });
  assert.deepEqual(audits()[0], { actor_id: ME.id, action: 'user.role_change', entity: 'user', entity_id: U, meta: { from: 'customer', to: 'admin' } });
});
test('updateCustomer: آخر مشرف → 409، ولا Audit', async () => {
  profile({ role: 'admin', is_banned: false });
  on('rpc/set_user_role', 'POST', () => Response.json({ code: 'P0001', message: 'last_admin' }, { status: 400 }));
  await assert.rejects(A.updateCustomer(ME, U, { role: 'customer' }), (e: any) => e.status === 409);
  assert.equal(audits().length, 0);
});
test('updateCustomer: لا يُحظر مشرف، ولا يُرقّى محظور', async () => {
  profile({ role: 'admin', is_banned: false });
  await assert.rejects(A.updateCustomer(ME, U, { is_banned: true }), (e: any) => e.status === 400);
  calls = []; routes = [];
  profile({ role: 'customer', is_banned: true });
  await assert.rejects(A.updateCustomer(ME, U, { role: 'admin' }), (e: any) => e.status === 400);
  assert.equal(calls.filter((c) => c.method !== 'GET').length, 0);
});
test('updateCustomer: الحظر يحفظ السبب في الملف ولا يسجّله في Audit، ورفع الحظر يمسحه', async () => {
  profile({ role: 'customer', is_banned: false });
  await A.updateCustomer(ME, U, { is_banned: true, ban_reason: 'احتيال برقم 0555' });
  const up = calls.find((c) => c.method === 'PATCH')!;
  assert.equal(up.body.is_banned, true); assert.equal(up.body.ban_reason, 'احتيال برقم 0555'); assert.ok(up.body.banned_at);
  assert.equal(audits()[0].action, 'user.ban'); assert.deepEqual(audits()[0].meta, {});
  calls = []; routes = [];
  profile({ role: 'customer', is_banned: true });
  await A.updateCustomer(ME, U, { is_banned: false });
  assert.deepEqual(calls.find((c) => c.method === 'PATCH')!.body, { is_banned: false, banned_at: null, ban_reason: null });
});
test('CustomerPatch: يرفض الطلب الفارغ والحقول غير المسموحة', () => {
  assert.throws(() => S.CustomerPatch.parse({}));
  for (const k of ['full_name', 'email', 'id']) assert.throws(() => S.CustomerPatch.parse({ is_banned: true, [k]: 'x' }), k);
  assert.throws(() => S.CustomerPatch.parse({ role: 'owner' }));
});
test('حساب محظور عند الشراء → 403 برسالة عربية', () => {
  assert.throws(() => C.cartError({ message: 'account_banned' }), (e: any) => e.status === 403 && /موقوف/.test(e.message));
});

// ===== الإعدادات =====
test('SettingsInput: واتساب بالصيغة الدولية فقط، وبريد صالح', () => {
  assert.equal(S.SettingsInput.parse({ support_email: ' BaktStore@Gmail.com ' }).support_email, 'baktstore@gmail.com');
  for (const w of ['+966557580122', '0557580122', '9665a', '1234567', 'x'.repeat(16)]) assert.throws(() => S.SettingsInput.parse({ whatsapp: w }), w);
  assert.throws(() => S.SettingsInput.parse({ support_email: 'nope' }));
  assert.throws(() => S.SettingsInput.parse({ tagline: 'x'.repeat(161) }));
  assert.throws(() => S.SettingsInput.parse({ id: 2 }));
  assert.equal(S.SettingsInput.parse({ footer_description: ' سطر\r\nثانٍ ' }).footer_description, 'سطر\nثانٍ');
  assert.equal(S.SettingsInput.parse({ footer_description: null }).footer_description, null);
  assert.throws(() => S.SettingsInput.parse({ footer_description: 'x'.repeat(501) }));
});
test('updateSettings: upsert على الصف 1 فقط + Audit بأسماء الحقول', async () => {
  await A.updateSettings(ME, { whatsapp: '966557580122', tagline: '' as any });
  const up = calls.find((c) => c.url.includes('store_settings'))!;
  assert.deepEqual(up.body, { id: 1, whatsapp: '966557580122', tagline: null });
  assert.deepEqual(audits()[0].meta, { fields: ['whatsapp', 'tagline'] });
  await assert.rejects(A.updateSettings(ME, {}), (e: any) => e.status === 400);
});

// ===== تيليجرام =====
test('notifyTelegram: بلا إعداد لا يرسل شيئًا', async () => {
  assert.equal(await N.notifyTelegram('x'), false);
  assert.equal(calls.length, 0);
});
test('notifyTelegram: يرسل للمحادثة المحددة، ولا يرمي عند فشل الشبكة', async () => {
  Object.assign(process.env, { TELEGRAM_BOT_TOKEN: '123:abc', TELEGRAM_CHAT_ID: '42' });
  on('api.telegram.org', 'POST', () => Response.json({ ok: true }));
  assert.equal(await N.notifyTelegram('<b>hi</b>'), true);
  const c = calls[0]; assert.match(c.url, /bot123:abc\/sendMessage$/); assert.equal(c.body.chat_id, '42'); assert.equal(c.body.parse_mode, 'HTML');
  routes = []; routes.push(() => { throw new Error('network down'); });
  assert.equal(await N.notifyTelegram('x'), false);
});
test('notifyPayment: طلب مدفوع → رسالة بالمنتج والمبلغ (مع تهريب HTML)، والمكرر لا يُنبَّه عنه', async () => {
  Object.assign(process.env, { TELEGRAM_BOT_TOKEN: '1:a', TELEGRAM_CHAT_ID: '42' });
  on('/rest/v1/orders', 'GET', () => Response.json({ id: 'abcdef12-0000-0000-0000-000000000000', product_name: '<script>x</script>', total_halalas: 4500, fulfillment_status: 'fulfilled', coupon_code: null }));
  on('api.telegram.org', 'POST', () => Response.json({ ok: true }));
  await O.notifyPayment('ok', 'o', 4500);
  const msg = calls.find((c) => c.url.includes('telegram'))!.body.text as string;
  assert.match(msg, /طلب جديد مدفوع/); assert.match(msg, /&lt;script&gt;/); assert.doesNotMatch(msg, /<script>/);
  assert.match(msg, /shop\.example\.com\/admin\/orders\/abcdef12/);
  calls = [];
  await O.notifyPayment('duplicate_event', 'o', 4500);
  assert.equal(calls.length, 0);
});
test('notifyPayment: فشل التسليم → تنبيه أحمر، وخطأ قاعدة البيانات لا يُرمى', async () => {
  Object.assign(process.env, { TELEGRAM_BOT_TOKEN: '1:a', TELEGRAM_CHAT_ID: '42' });
  on('/rest/v1/orders', 'GET', () => Response.json({ id: 'abcdef12', product_name: 'x', total_halalas: 100, fulfillment_status: 'failed', coupon_code: null }));
  on('api.telegram.org', 'POST', () => Response.json({ ok: true }));
  await O.notifyPayment('ok', 'o', 100);
  assert.match(calls.find((c) => c.url.includes('telegram'))!.body.text, /تعذّر تسليمه/);
  routes = []; routes.push(() => { throw new Error('db down'); });
  await O.notifyPayment('ok', 'o', 100);                       // لا يرمي
});
