import 'server-only';
import { z } from 'zod';

/*
 * متغيرات البيئة مقسّمة حسب الاستخدام، فغياب مفاتيح الدفع لا يُعطّل لوحة الإدارة مثلًا.
 * NEXT_PUBLIC_* تُكتب بالاسم الصريح لأن Next يضمّن قيمها وقت البناء (متغيرات البناء في Cloudflare)،
 * فتعمل حتى لو لم تُضف كمتغيرات تشغيل. الأسرار تُقرأ وقت التشغيل فقط (Variables and Secrets).
 */
const pub = () => ({
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
});

const supabaseSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
});
const paymentSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.string().url(),
  MOYASAR_SECRET_KEY: z.string().min(10),
  MOYASAR_PUBLISHABLE_KEY: z.string().min(10),
  MOYASAR_WEBHOOK_SECRET: z.string().min(16),
});

/** يتحقق ويرمي خطأً يذكر أسماء المتغيرات الناقصة فقط (بلا قيم) ليظهر في سجلات Cloudflare */
function load<T extends z.ZodTypeAny>(schema: T, group: string): z.infer<T> {
  const r = schema.safeParse({ ...process.env, ...Object.fromEntries(Object.entries(pub()).filter(([, v]) => v)) });
  if (r.success) return r.data;
  const names = [...new Set(r.error.issues.map((i) => String(i.path[0])))].join(', ');
  const msg = `missing_env(${group}): ${names}`;
  console.error(msg);
  throw new Error(msg);
}

let sb: z.infer<typeof supabaseSchema> | undefined;
let pay: z.infer<typeof paymentSchema> | undefined;
/** للخادم: Supabase بصلاحية service_role */
export const supabaseEnv = () => (sb ??= load(supabaseSchema, 'supabase'));
/** للدفع و Webhook: مفاتيح Moyasar */
export const paymentEnv = () => (pay ??= load(paymentSchema, 'payments'));
