'use client';
import { usePathname } from 'next/navigation';
import { setPending, usePending } from '@/lib/pending-nav';
import Skeleton from './Skeleton';

/** محتوى اللوحة: هيكل فوري عند اختيار صفحة من القائمة، ثم تدخل أقسام الصفحة بالتتابع (‎.admin-enter) */
export default function AdminArea({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const waiting = !!usePending(path)?.startsWith('/admin');
  return (
    <div className="relative min-w-0" onClick={(e) => {
      // أي رابط داخل اللوحة يستجيب فورًا، لا روابط القائمة وحدها
      const a = (e.target as Element).closest('a');
      if (a && !a.target && a.origin === location.origin && a.pathname.startsWith('/admin') && a.pathname !== path && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) setPending({ from: path, to: a.pathname });
    }}>
      <div key={path} className="admin-enter space-y-5">{children}</div>
      {waiting && <div className="absolute inset-0 z-20 min-h-[70vh] bg-page"><div className="sticky top-24"><Skeleton kind="admin" /></div></div>}
    </div>
  );
}
