'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

// شريط تقدّم رفيع أثناء التنقل بين الصفحات: يعطي إحساسًا فوريًا بالاستجابة بلا أي تأخير للتنقل نفسه
export default function RouteProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle');
  const prev = useRef(`${pathname}?${search}`);
  const guard = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {                         // اكتمل التنقل
    const key = `${pathname}?${search}`;
    if (prev.current === key) return;
    prev.current = key;
    clearTimeout(guard.current);
    setState('done');
    const t = setTimeout(() => setState('idle'), 500);
    return () => clearTimeout(t);
  }, [pathname, search]);

  useEffect(() => {                         // بدء التنقل عند الضغط على رابط داخلي
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a || a.target || a.hasAttribute('download')) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
      setState('loading');
      clearTimeout(guard.current);
      guard.current = setTimeout(() => setState('idle'), 12000);   // صمام أمان
    };
    document.addEventListener('click', onClick, true);
    return () => { document.removeEventListener('click', onClick, true); clearTimeout(guard.current); };
  }, []);

  return <div className="route-progress" data-state={state} aria-hidden="true" />;
}
