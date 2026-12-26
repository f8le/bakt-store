import { NextResponse } from 'next/server';
import { handle, noStore } from '@/lib/api';
import { currentUser } from '@/lib/auth';
import { admin } from '@/lib/supabase/admin';

/** نبضة نشاط الموظف. staff=false يوقف النبض في المتصفح. الوقت يُحسب في القاعدة ولا يُقبل من العميل */
export const POST = () => handle(async () => {
  const user = await currentUser();
  if (!user) return NextResponse.json({ staff: false }, { headers: noStore });
  const { data, error } = await admin().rpc('staff_ping', { p_user: user.id });
  if (error) throw error;
  return NextResponse.json({ staff: data === true }, { headers: noStore });
});
