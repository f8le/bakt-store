import 'server-only';
import { userClient } from './supabase/server';
import { admin } from './supabase/admin';

import { HttpError } from './http-error';
export { HttpError };
import { cache } from 'react';
import { unverifiedSub } from './jwt-sub';
import { PERMS, isPerm, type Perm } from './staff';

/** المستخدم الحالي أو null بعد تحقق Supabase من الـ JWT (لا نثق بالكوكي فقط). مرة واحدة لكل طلب، يشاركها الـ layout والصفحة ودوال البيانات */
export const currentUser = cache(async () => {
  const sb = await userClient();
  const { data: { user } } = await sb.auth.getUser();
  return user;
});

/** owner = المالك (role=admin) وله كل شيء. الموظف له الصلاحيات المفعّلة في perms فقط */
export type Access = { id: string; email?: string; owner: boolean; perms: Perm[] };

// الدور والصلاحيات من جداول القاعدة وليس من user_metadata (الأخير قابل للتعديل من العميل).
// أي خطأ في قراءة الموظف = بلا صلاحية، والمالك لا يتأثر به.
async function rightsOf(id: string): Promise<Pick<Access, 'owner' | 'perms'> | null> {
  const [{ data: p }, { data: s }] = await Promise.all([
    admin().from('profiles').select('role,is_banned').eq('id', id).maybeSingle(),
    admin().from('staff').select('permissions').eq('user_id', id).eq('is_active', true).maybeSingle(),
  ]);
  if (p?.role === 'admin') return { owner: true, perms: [...PERMS] };
  if (!p || p.is_banned || !s) return null;
  return { owner: false, perms: ((s.permissions ?? []) as string[]).filter(isPerm) };
}

/**
 * المالك أو الموظف الحالي أو null، مرة واحدة لكل طلب.
 * قراءة الصلاحيات تبدأ مع التحقق من الجلسة لا بعده، بمعرّف من الكوكي؛ ولا تُعتمد إلا إن طابق المستخدم الذي أكّده Supabase.
 */
export const currentAccess = cache(async (): Promise<Access | null> => {
  const { data: { session } } = await (await userClient()).auth.getSession();
  const hint = unverifiedSub(session?.access_token);
  const early = hint ? rightsOf(hint).catch(() => null) : null;
  const user = await currentUser();
  if (!user) return null;
  const rights = early && user.id === hint ? await early : await rightsOf(user.id);
  return rights && { id: user.id, email: user.email, ...rights };
});

export async function requireUser() {
  const user = await currentUser();
  if (!user) throw new HttpError(401, 'يجب تسجيل الدخول أولًا');
  return user;
}

/** المالك فقط */
export async function requireAdmin() {
  const me = await currentAccess();
  if (me?.owner) return me;
  await requireUser();
  throw new HttpError(403, 'غير مصرح لك بهذه العملية');
}

/** المالك، أو موظف له واحدة من هذه الصلاحيات على الأقل */
export const can = (me: Access | null, ...any: Perm[]) => !!me && (me.owner || any.some((p) => me.perms.includes(p)));
export async function requirePerm(...any: [Perm, ...Perm[]]) {
  const me = await currentAccess();
  if (me && can(me, ...any)) return me;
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
