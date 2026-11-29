import { test, before, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

const FULL = {
  NEXT_PUBLIC_SITE_URL: 'https://shop.example.com', NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'a'.repeat(30),
  SUPABASE_SERVICE_ROLE_KEY: 'SERVICE-KEY-VALUE-' + 's'.repeat(20), MOYASAR_SECRET_KEY: 'sk_test_123456789', MOYASAR_PUBLISHABLE_KEY: 'pk_test_123456789', MOYASAR_WEBHOOK_SECRET: 'whsec_test_0123456789abcdef',
};
const saved = { ...process.env };
beforeEach(() => { Object.assign(process.env, FULL); });
afterEach(() => { for (const k of Object.keys(FULL)) delete process.env[k]; Object.assign(process.env, saved); });

let env: any, GET: (r: Request) => Promise<Response>, middleware: any, NextRequest: any;
before(async () => {
  Object.assign(process.env, FULL);
  ({ env } = await import('../src/lib/env'));
  ({ GET } = await import('../src/app/api/health/route'));
  ({ middleware } = await import('../src/middleware')); ({ NextRequest } = await import('next/server'));
});

test('env: ينظّف المسافات والأسطر الزائدة (لصق من الجوال)', () => {
  process.env.SUPABASE_SERVICE_ROLE_KEY = '  ' + FULL.SUPABASE_SERVICE_ROLE_KEY + '\n';
  assert.equal(env().SUPABASE_SERVICE_ROLE_KEY, FULL.SUPABASE_SERVICE_ROLE_KEY);
  process.env.NEXT_PUBLIC_SITE_URL = 'https://shop.example.com///';
  assert.equal(env().NEXT_PUBLIC_SITE_URL, 'https://shop.example.com');
});
test('env: نقص متغير يفشل عند استخدامه فقط ولا يعطّل غيره', () => {
  delete process.env.MOYASAR_SECRET_KEY;
  assert.doesNotThrow(() => env().SUPABASE_SERVICE_ROLE_KEY);           // لوحة الإدارة لا تحتاج مفتاح Moyasar
  assert.throws(() => env().MOYASAR_SECRET_KEY, /MOYASAR_SECRET_KEY/);
});
test('env: رسالة الخطأ تحوي الاسم ولا تحوي القيمة أبدًا', () => {
  process.env.MOYASAR_WEBHOOK_SECRET = 'short';                          // قصير جدًا
  try { env().MOYASAR_WEBHOOK_SECRET; assert.fail('يجب أن يفشل'); } catch (e: any) { assert.match(e.message, /MOYASAR_WEBHOOK_SECRET/); assert.ok(!e.message.includes('short')); }
});
test('env: عنوان موقع غير صالح يُرفض', () => {
  process.env.NEXT_PUBLIC_SITE_URL = 'not a url'; assert.throws(() => env().NEXT_PUBLIC_SITE_URL, /NEXT_PUBLIC_SITE_URL/);
  process.env.NEXT_PUBLIC_SITE_URL = ''; assert.throws(() => env().NEXT_PUBLIC_SITE_URL);
});

test('health: كل شيء سليم → 200', async () => {
  const r = await GET(new Request('https://shop.example.com/api/health')); const j = await r.json();
  assert.equal(r.status, 200); assert.deepEqual(j, { ok: true, missing: [], siteUrlMatchesThisSite: true });
});
test('health: يعرض أسماء الناقص فقط (503) ولا يسرّب أي قيمة', async () => {
  delete process.env.MOYASAR_SECRET_KEY; process.env.SUPABASE_SERVICE_ROLE_KEY = 'x';
  const r = await GET(new Request('https://shop.example.com/api/health')); const t = await r.text(); const j = JSON.parse(t);
  assert.equal(r.status, 503); assert.deepEqual(j.missing.sort(), ['MOYASAR_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY']);
  for (const v of Object.values(FULL)) assert.ok(!t.includes(v), 'تسريب قيمة');
});
test('health: يكشف عدم تطابق عنوان الموقع المثبّت مع الموقع الفعلي', async () => {
  process.env.NEXT_PUBLIC_SITE_URL = 'https://example.com';
  const j = await (await GET(new Request('https://shop.example.com/api/health'))).json();
  assert.equal(j.siteUrlMatchesThisSite, false);
});

// ===== CSRF: عنوان مضبوط خطأ لا يكسر الموقع، والمهاجم يبقى مرفوضًا =====
const mw = (origin?: string, method = 'POST', path = '/api/auth/signout') =>
  middleware(new NextRequest('https://shop.example.com' + path, { method, headers: origin ? { origin } : {} }));
test('CSRF: عنوان مضبوط خاطئ (example.com) لا يمنع الطلبات من الموقع نفسه', async () => {
  process.env.NEXT_PUBLIC_SITE_URL = 'https://example.com';
  assert.notEqual((await mw('https://shop.example.com')).status, 403);
});
test('CSRF: ما زال يرفض المواقع الأخرى والأشباه وغياب Origin', async () => {
  process.env.NEXT_PUBLIC_SITE_URL = 'https://example.com';
  for (const o of ['https://evil.com', 'https://shop.example.com.evil.com', 'http://shop.example.com', 'https://shop.example.com:8443', 'null', undefined])
    assert.equal((await mw(o as any)).status, 403, String(o));
});
test('CSRF: الخروج وطلبات الإدارة من موقع آخر مرفوضة', async () => {
  for (const p of ['/api/auth/signout', '/api/admin/products', '/api/checkout']) assert.equal((await mw('https://evil.com', 'POST', p)).status, 403, p);
});
