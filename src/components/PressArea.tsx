'use client';
import { usePathname } from 'next/navigation';
import { setPending, tracksNav } from '@/lib/pending-nav';
import { press } from './motion';

/** غلاف الشريطين: أيقونة الرابط أو الزر ترتد لحظة اللمس، وروابط التبويبات تُظهر وجهتها فورًا بلا انتظار الخادم */
export default function PressArea({ className, children }: { className?: string; children: React.ReactNode }) {
  const path = usePathname();
  return (
    <div className={className}
      onPointerDown={(e) => { if (e.button === 0) press((e.target as Element).closest('a, button')?.querySelector('svg')); }}
      onClick={(e) => {
        const a = (e.target as Element).closest('a');
        if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        setPending(tracksNav(path, a.pathname) ? { from: path, to: a.pathname } : null);
      }}>{children}</div>
  );
}
