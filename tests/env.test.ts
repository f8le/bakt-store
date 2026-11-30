import { test } from 'node:test';
import assert from 'node:assert/strict';

// بيئة ناقصة: مفتاح Supabase موجود، ومفاتيح Moyasar غائبة (حالة النشر الأولى)
Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'super-secret-value-123456' });
for (const k of ['MOYASAR_SECRET_KEY', 'MOYASAR_PUBLISHABLE_KEY', 'MOYASAR_WEBHOOK_SECRET', 'NEXT_PUBLIC_SITE_URL']) delete process.env[k];

test('غياب مفاتيح الدفع لا يعطّل عميل الإدارة', async () => {
  const { supabaseEnv } = await import('../src/lib/env');
  assert.equal(supabaseEnv().NEXT_PUBLIC_SUPABASE_URL, 'https://x.supabase.co');
});
test('الخطأ يذكر أسماء المتغيرات الناقصة فقط، بلا أي قيمة', async () => {
  const { paymentEnv } = await import('../src/lib/env');
  const orig = console.error; const logged: string[] = []; console.error = (m: string) => logged.push(m);
  try {
    assert.throws(() => paymentEnv(), (e: Error) =>
      /missing_env\(payments\)/.test(e.message) && /MOYASAR_SECRET_KEY/.test(e.message) && /MOYASAR_WEBHOOK_SECRET/.test(e.message)
      && !e.message.includes('super-secret'));
    assert.ok(logged.some((m) => m.includes('MOYASAR_PUBLISHABLE_KEY')), 'يُسجَّل في سجلات Cloudflare');
  } finally { console.error = orig; }
});
