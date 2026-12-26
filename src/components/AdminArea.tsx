'use client';
import { usePathname } from 'next/navigation';
import { usePending } from '@/lib/pending-nav';
import Skeleton from './Skeleton';

/** محتوى اللوحة: هيكل فوري عند اختيار صفحة من القائمة، ثم تدخل أقسام الصفحة بالتتابع (‎.admin-enter) */
export default function AdminArea({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const waiting = !!usePending(path)?.startsWith('/admin');
  return (
    <div className="relative min-w-0">
      <div key={path} className="admin-enter space-y-5">{children}</div>
      {waiting && <div className="absolute inset-0 z-20 min-h-[70vh] bg-page"><Skeleton kind="admin" /></div>}
    </div>
  );
}
