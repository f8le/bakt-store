import 'server-only';
import { userClient } from './supabase/server';
import { admin } from './supabase/admin';

import { HttpError } from './http-error';
export { HttpError };
import { cache } from 'react';
import { unverifiedSub } from './jwt-sub';

/** المستخدم الحالي أو null بعد تحقق Supabase من الـ JWT (لا نثق بالكوكي فقط). مرة واحدة لكل طلب، يشاركها الـ layout والصفحة ودوال البيانات */
export const currentUser = cache(async () => {
  const sb = await userClient();
  const { data: { user } } = await sb.auth.getUser();
  return user;
});

// الدور يُقرأ من جدول profiles وليس من user_metadata (الأخير قابل للتعديل من العميل)
const roleOf = async (id: string) => (await admin().from('profiles').select('role').eq('id', id).maybeSingle()).data?.role;

/**
 * الأدمن الحالي أو null، مرة واحدة لكل طلب.
 * قراءة الدور تبدأ مع التحقق من الجلسة لا بعده، بمعرّف من الكوكي؛ ولا تُعتمد إلا إن طابق المستخدم الذي أكّده Supabase.
 */
export const currentAdmin = cache(async () => {
  const { data: { session } } = await (await userClient()).auth.getSession();
  const hint = unverifiedSub(session?.access_token);
  const early = hint ? roleOf(hint).catch(() => undefined) : null;
  const user = await currentUser();
  if (!user) return null;
  const role = early && user.id === hint ? await early : await roleOf(user.id);
  return role === 'admin' ? user : null;
});

export async function requireUser() {
  const user = await currentUser();
  if (!user) throw new HttpError(401, 'يجب تسجيل الدخول أولًا');
  return user;
}

export async function requireAdmin() {
  const user = await currentAdmin();
  if (user) return user;
  await requireUser();
  throw new HttpError(403, 'غير مصرح لك بهذه العملية');
}

import { redirect } from 'next/navigation';
/** للصفحات (وليس الـ API): يحوّل لتسجيل الدخول مع العودة بعده */
export async function requirePageUser(next: string) {
  const user = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return { user, sb: await userClient() };
}
