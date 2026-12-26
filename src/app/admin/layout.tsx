import type { Metadata } from 'next';
import AdminNav from '@/components/AdminNav';
import AdminArea from '@/components/AdminArea';
import { currentAdmin } from '@/lib/auth';

export const metadata: Metadata = { title: 'لوحة الإدارة', robots: { index: false, follow: false } };

// الـ layout للعرض فقط: كل صفحة وكل دالة بيانات تتحقق من الصلاحية بنفسها.
// القائمة تظهر للأدمن فقط، فغير الأدمن يرى صفحة 404 عادية بلا أي أثر للوحة.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await currentAdmin())) return <>{children}</>;
  return (
    <div className="grid gap-5 md:grid-cols-[210px_minmax(0,1fr)]">
      <AdminNav />
      <AdminArea>{children}</AdminArea>
    </div>
  );
}
