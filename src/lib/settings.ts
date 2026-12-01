import 'server-only';
import { cache } from 'react';
import { createClient } from '@supabase/supabase-js';
import { SITE } from './site';

export type StoreSettings = { whatsapp: string; email: string; tagline: string };

/** إعدادات المتجر من لوحة الإدارة (store_settings)، والقيم الفارغة تعود للافتراضي في site.ts. مرة لكل طلب */
export const getSettings = cache(async (): Promise<StoreSettings> => {
  const fallback = { whatsapp: SITE.whatsapp, email: SITE.email, tagline: SITE.tagline };
  try {
    const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
    const { data } = await sb.from('store_settings').select('whatsapp,support_email,tagline').eq('id', 1).maybeSingle();
    return { whatsapp: data?.whatsapp || fallback.whatsapp, email: data?.support_email || fallback.email, tagline: data?.tagline || fallback.tagline };
  } catch { return fallback; }                         // الجدول غير موجود بعد أو خطأ شبكة: الموقع يعمل بالافتراضي
});

/** نص وسائل التواصل المستخدم في الصفحات */
export const contactLine = (s: StoreSettings) => `واتساب: ${s.whatsapp} — البريد الإلكتروني: ${s.email}`;
