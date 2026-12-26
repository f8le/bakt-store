'use client';
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { formatSAR } from '@/lib/format';
import { motionOK } from './motion';

const never = () => () => {};
const useIso = typeof window === 'undefined' ? () => {} : useLayoutEffect;

/** رقم يعدّ حتى قيمته عند فتح الصفحة أو تغيّر الفترة. عند التحميل الكامل يظهر الرقم الصحيح مباشرة بلا رجوع للصفر */
export default function CountUp({ value, money = false }: { value: number; money?: boolean }) {
  const hydrating = useSyncExternalStore(never, () => false, () => true);
  const [shown, setShown] = useState(value);
  const from = useRef<number | null>(hydrating ? value : 0);
  useIso(() => {
    const start = from.current ?? 0;
    if (start === value || !motionOK()) { from.current = value; setShown(value); return; }
    const t0 = performance.now();
    let id = 0;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - t0) / 700));
      const v = p === 1 ? value : Math.round(start + (value - start) * (1 - (1 - p) ** 3));
      from.current = v;
      setShown(v);
      if (p < 1) id = requestAnimationFrame(tick);
    };
    tick(t0);
    return () => cancelAnimationFrame(id);
  }, [value]);
  return <><span aria-hidden="true">{money ? formatSAR(shown) : shown}</span><span className="sr-only">{money ? formatSAR(value) : value}</span></>;
}
