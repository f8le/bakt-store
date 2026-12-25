'use client';
import { useEffect, useRef } from 'react';

const MAX = 10;        // أقصى ميلان بالدرجات
const TOUCH_WAIT = 60; // مهلة اللمس: إن كان سحبًا للتمرير فلا ميلان
const HOLD = 150;      // أقل مدة ظهور حتى تُرى الحركة في الضغطة السريعة

/** ميلان ثلاثي الأبعاد نحو مكان الضغطة ثم رجوع مرن (.tilt في globals.css). الضغط على الأزرار داخله لا يحرّكه */
export default function Tilt({ className = '', children }: { className?: string; children: React.ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  const off = useRef<ReturnType<typeof setTimeout>>(undefined);
  const since = useRef(0);
  useEffect(() => () => { clearTimeout(wait.current); clearTimeout(off.current); }, []);

  const press = () => { wait.current = undefined; since.current = Date.now(); el.current?.setAttribute('data-pressed', ''); };
  function down(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || (e.target as Element).closest('button')) return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--rx', `${(0.5 - (e.clientY - r.top) / r.height) * 2 * MAX}deg`);
    e.currentTarget.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 2 * MAX}deg`);
    clearTimeout(wait.current); clearTimeout(off.current);
    if (e.pointerType === 'mouse') press(); else wait.current = setTimeout(press, TOUCH_WAIT);
  }
  function release(tap: boolean) {
    if (wait.current) { clearTimeout(wait.current); wait.current = undefined; if (!tap) return; press(); }
    if (!el.current?.hasAttribute('data-pressed')) return;
    clearTimeout(off.current);
    off.current = setTimeout(() => el.current?.removeAttribute('data-pressed'), tap ? Math.max(0, HOLD - (Date.now() - since.current)) : 0);
  }
  return <div ref={el} className={`tilt ${className}`} onPointerDown={down} onPointerUp={() => release(true)} onPointerCancel={() => release(false)} onPointerLeave={() => release(false)} onDragStart={() => release(false)}>{children}</div>;
}
