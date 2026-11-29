import { SITE } from '@/lib/site';
import { userClient } from '@/lib/supabase/server';
import NavShell from './NavShell';

export default async function Header() {
  const sb = await userClient();
  const { data: { user } } = await sb.auth.getUser();
  const isAdmin = user ? (await sb.from('profiles').select('role').eq('id', user.id).maybeSingle()).data?.role === 'admin' : false;
  return <NavShell nameAr={SITE.nameAr} nameEn={SITE.nameEn} authed={!!user} isAdmin={isAdmin} />;
}
