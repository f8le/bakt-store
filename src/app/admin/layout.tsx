import type { Metadata } from 'next';
import AdminNav from '@/components/AdminNav';
import AdminArea from '@/components/AdminArea';
import { StaffFlag } from '@/components/staff/StaffPing';
import { currentAccess } from '@/lib/auth';

export const metadata: Metadata = { title: 'لوحة الإدارة', robots: { index: false, follow: false } };

// الـ layout للعرض فقط: كل صفحة وكل دالة بيانات تتحقق من الصلاحية بنفسها.
// القائمة تظهر للمالك والموظفين (كلٌّ بأقسامه)، وغيرهم يرى صفحة 404 عادية بلا أي أثر للوحة.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await currentAccess();
  if (!me) return <>{children}</>;
  return (
    <div className="grid gap-5 md:grid-cols-[210px_minmax(0,1fr)]">
      <AdminNav owner={me.owner} perms={me.perms} />
      <StaffFlag on={!me.owner} />
      <AdminArea>{children}</AdminArea>
    </div>
  );
}
