'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { motionOK } from './motion';

const TOUCH_WAIT = 60; // مهلة اللمس: إن كان سحبًا للتمرير فلا ميلان
const HOLD = 280;      // أقل مدة ظهور حتى تُرى الحركة في الضغطة السريعة

const OPEN_AFTER = 200; // ننتظر من لحظة الميلان قبل فتح الرابط، وإلا تبدّلت الصفحة قبل أن يُرى

/** ميلان ثلاثي الأبعاد نحو مكان الضغطة ثم رجوع مرن (.tilt في globals.css). الضغط على الأزرار داخله لا يحرّكه */
export default function Tilt({ className = '', max = 16, children }: { className?: string; /** أقصى ميلان بالدرجات (أقل للعناصر العريضة) */ max?: number; children: React.ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const nav = useRef<ReturnType<typeof setTimeout>>(undefined);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  const off = useRef<ReturnType<typeof setTimeout>>(undefined);
  const since = useRef(0);
  const tapped = useRef(false); // في اللمس يأتي pointerleave بعد pointerup مباشرة: لا يقطع حركة الضغطة
  useEffect(() => () => { clearTimeout(wait.current); clearTimeout(off.current); clearTimeout(nav.current); }, []);

  const press = () => { wait.current = undefined; since.current = Date.now(); el.current?.setAttribute('data-pressed', ''); };
  function down(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || (e.target as Element).closest('button')) return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--rx', `${(0.5 - (e.clientY - r.top) / r.height) * 2 * max}deg`);
    e.currentTarget.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 2 * max}deg`);
    clearTimeout(wait.current); clearTimeout(off.current); tapped.current = false;
    if (e.pointerType === 'mouse') press(); else wait.current = setTimeout(press, TOUCH_WAIT);
  }
  function release(tap: boolean) {
    if (tapped.current) return;
    tapped.current = tap;
    if (wait.current) { clearTimeout(wait.current); wait.current = undefined; if (!tap) return; press(); }
    if (!el.current?.hasAttribute('data-pressed')) return;
    clearTimeout(off.current);
    off.current = setTimeout(() => el.current?.removeAttribute('data-pressed'), tap ? Math.max(0, HOLD - (Date.now() - since.current)) : 0);
  }
  // preventDefault يوقف انتقال <Link> فقط، ويبقى onClick الخاص به يعمل. الكيبورد وفتح تبويب جديد بلا تغيير
  function click(e: React.MouseEvent<HTMLDivElement>) {
    const a = (e.target as Element).closest('a');
    if (!a || a.origin !== location.origin || a.target || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!el.current?.hasAttribute('data-pressed') || !motionOK()) return;
    e.preventDefault();
    const href = a.pathname + a.search + a.hash;
    clearTimeout(nav.current);
    nav.current = setTimeout(() => router.push(href), Math.max(0, OPEN_AFTER - (Date.now() - since.current)));
  }
  return <div ref={el} className={`tilt ${className}`} onClickCapture={click} onPointerDown={down} onPointerUp={() => release(true)} onPointerCancel={() => release(false)} onPointerLeave={() => release(false)} onDragStart={() => release(false)}>{children}</div>;
}
