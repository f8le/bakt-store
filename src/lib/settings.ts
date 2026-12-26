import 'server-only';
import { cache } from 'react';
import { createClient } from '@supabase/supabase-js';
import { SITE } from './site';
import { readGuide, readSocials, type Guide } from './store-content';

export type StoreSettings = { whatsapp: string; email: string; tagline: string; footer: string; socials: ReturnType<typeof readSocials>; freelanceDoc: string | null; guide: Guide };

/** إعدادات المتجر من لوحة الإدارة (store_settings)، والقيم الفارغة تعود للافتراضي في site.ts. مرة لكل طلب */
export const getSettings = cache(async (): Promise<StoreSettings> => {
  const fallback = { whatsapp: SITE.whatsapp, email: SITE.email, tagline: SITE.tagline, footer: SITE.tagline, socials: readSocials(null), freelanceDoc: null, guide: readGuide(null) };
  try {
    const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
    // select('*') حتى لا يفشل الاستعلام كله إن لم يُنفَّذ ملف SQL لعمود جديد بعد
    const { data } = await sb.from('store_settings').select('*').eq('id', 1).maybeSingle();
    const tagline = data?.tagline || fallback.tagline;
    return { whatsapp: data?.whatsapp || fallback.whatsapp, email: data?.support_email || fallback.email, tagline, footer: data?.footer_description || tagline,
      socials: readSocials(data?.socials), freelanceDoc: data?.freelance_doc || null, guide: readGuide(data?.guide) };
  } catch { return fallback; }                         // الجدول غير موجود بعد أو خطأ شبكة: الموقع يعمل بالافتراضي
});

/** نص وسائل التواصل المستخدم في الصفحات */
export const contactLine = (s: StoreSettings) => `واتساب: ${s.whatsapp} — البريد الإلكتروني: ${s.email}`;
