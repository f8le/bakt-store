import type { Metadata } from 'next';
import AdminNav from '@/components/AdminNav';
import { currentUser } from '@/lib/auth';
import { admin } from '@/lib/supabase/admin';

export const metadata: Metadata = { title: 'لوحة الإدارة', robots: { index: false, follow: false } };

// الـ layout للعرض فقط: كل صفحة وكل دالة بيانات تتحقق من الصلاحية بنفسها.
// القائمة تظهر للأدمن فقط، فغير الأدمن يرى صفحة 404 عادية بلا أي أثر للوحة.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  const isAdmin = user ? (await admin().from('profiles').select('role').eq('id', user.id).maybeSingle()).data?.role === 'admin' : false;
  if (!isAdmin) return <>{children}</>;
  return (
    <div className="grid gap-5 md:grid-cols-[210px_minmax(0,1fr)]">
      <AdminNav />
      <div className="min-w-0 space-y-5">{children}</div>
    </div>
  );
}
