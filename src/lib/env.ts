import 'server-only';

// كل متغير يُتحقق منه عند استخدامه فقط، فنقص متغير لا يعطّل أجزاءً لا تحتاجه.
// الرسائل تحوي اسم المتغير فقط ولا تحوي قيمته أبدًا.
const need = (name: string, v: string | undefined, min: number): string => {
  const s = v?.trim();                       // يزيل المسافات/الأسطر التي تأتي عند اللصق من الجوال
  if (!s || s.length < min) throw new Error(`Missing or invalid environment variable: ${name}`);
  return s;
};
const siteUrl = (v: string | undefined): string => {
  const s = need('NEXT_PUBLIC_SITE_URL', v, 8).replace(/\/+$/, '');
  try { new URL(s); } catch { throw new Error('Missing or invalid environment variable: NEXT_PUBLIC_SITE_URL'); }
  return s;
};

export const ENV_NAMES = [
  'NEXT_PUBLIC_SITE_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'SUPABASE_SERVICE_ROLE_KEY', 'MOYASAR_SECRET_KEY', 'MOYASAR_PUBLISHABLE_KEY', 'MOYASAR_WEBHOOK_SECRET',
] as const;

export const env = () => ({
  // المتغيرات العامة بإشارة صريحة process.env.NEXT_PUBLIC_X ليستبدلها Next وقت البناء
  get NEXT_PUBLIC_SITE_URL() { return siteUrl(process.env.NEXT_PUBLIC_SITE_URL); },
  get NEXT_PUBLIC_SUPABASE_URL() { return need('NEXT_PUBLIC_SUPABASE_URL', process.env.NEXT_PUBLIC_SUPABASE_URL, 8); },
  get NEXT_PUBLIC_SUPABASE_ANON_KEY() { return need('NEXT_PUBLIC_SUPABASE_ANON_KEY', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, 20); },
  get SUPABASE_SERVICE_ROLE_KEY() { return need('SUPABASE_SERVICE_ROLE_KEY', process.env.SUPABASE_SERVICE_ROLE_KEY, 20); },
  get MOYASAR_SECRET_KEY() { return need('MOYASAR_SECRET_KEY', process.env.MOYASAR_SECRET_KEY, 10); },
  get MOYASAR_PUBLISHABLE_KEY() { return need('MOYASAR_PUBLISHABLE_KEY', process.env.MOYASAR_PUBLISHABLE_KEY, 10); },
  get MOYASAR_WEBHOOK_SECRET() { return need('MOYASAR_WEBHOOK_SECRET', process.env.MOYASAR_WEBHOOK_SECRET, 16); },
});
