import type { Metadata } from 'next';
import AdminNav from '@/components/AdminNav';

export const metadata: Metadata = { title: 'لوحة الإدارة', robots: { index: false, follow: false } };

// الـ layout للعرض فقط. كل صفحة وكل دالة بيانات تتحقق من الصلاحية بنفسها
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="space-y-5"><AdminNav />{children}</div>;
}
