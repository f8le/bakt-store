'use client';
/**
 * حركات الواجهة الصغيرة (مستوحاة من معرض UI Moments — رخصة MIT).
 * كلها تحترم «تقليل الحركة» في إعدادات الجهاز، وتستخدم Web Animations API بلا مكتبات.
 */
import { useEffect, useRef, useState } from 'react';

export const CART_ADDED_EVENT = 'bakt:cart-added';

export function motionOK() {
  return typeof window !== 'undefined' && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    && typeof Element.prototype.animate === 'function';
}

/** نبضة: تكبير ثم رجوع بنابض */
export function pop(el: Element | null | undefined, scale = 1.28, duration = 480, delay = 0) {
  if (!el || !motionOK()) return;
  el.animate([{ scale: '1' }, { scale: '.75' }, { scale: String(scale) }, { scale: '.95' }, { scale: '1' }], { duration, delay, easing: 'ease-out' });
}

/** انفجار القلب: حلقة تتسع وشرارات تتطاير حول العنصر (طبقة مؤقتة فوق الصفحة لا تمس تخطيطه) */
export function heartBurst(el: Element | null) {
  if (!el || !motionOK()) return;
  const r = el.getBoundingClientRect();
  const size = Math.max(r.width, r.height, 40);
  const layer = document.createElement('span');
  layer.setAttribute('aria-hidden', 'true');
  Object.assign(layer.style, { position: 'fixed', left: `${r.left + r.width / 2}px`, top: `${r.top + r.height / 2}px`, width: '0', height: '0', pointerEvents: 'none', zIndex: '60' });
  const ring = document.createElement('span');
  Object.assign(ring.style, { position: 'absolute', width: `${size}px`, height: `${size}px`, left: `${-size / 2}px`, top: `${-size / 2}px`, borderRadius: '50%', border: '2px solid #ef4444', opacity: '0' });
  layer.append(ring);
  const sparks = Array.from({ length: 8 }, (_, i) => {
    const s = document.createElement('i');
    const d = i % 2 ? 4 : 6;
    Object.assign(s.style, { position: 'absolute', width: `${d}px`, height: `${d}px`, left: `${-d / 2}px`, top: `${-d / 2}px`, borderRadius: '50%', background: i % 2 ? 'var(--color-brand)' : '#ef4444', opacity: '0' });
    layer.append(s);
    return s;
  });
  document.body.append(layer);
  ring.animate([{ scale: '.4', opacity: .9 }, { scale: '1.6', opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.2,.7,.3,1)' });
  sparks.forEach((s, i) => {
    const a = (i / sparks.length) * Math.PI * 2 + 0.2;
    const dist = size / 2 + (i % 2 ? 12 : 20);
    s.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${Math.cos(a) * dist}px, ${Math.sin(a) * dist}px) scale(.2)`, opacity: 0 },
    ], { duration: 560, delay: 60, easing: 'cubic-bezier(.15,.75,.3,1)' });
  });
  setTimeout(() => layer.remove(), 700);
}

/** رقم يتدحرج لأعلى عند الزيادة ولأسفل عند النقصان (عدّاد السيارات) */
export function RollingNumber({ value, className = '' }: { value: number; className?: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const cur = useRef<HTMLSpanElement>(null);
  const prev = useRef(value);
  useEffect(() => {
    const old = prev.current;
    prev.current = value;
    if (old === value || !box.current || !cur.current || !motionOK()) return;
    const up = value > old;
    const ghost = document.createElement('span');
    ghost.textContent = String(old);
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.gridArea = '1 / 1';
    box.current.append(ghost);
    const t = { duration: 380, easing: 'cubic-bezier(.2,.9,.3,1.12)' };
    cur.current.animate([{ transform: `translateY(${up ? 100 : -100}%)`, opacity: .2 }, { transform: 'none', opacity: 1 }], t);
    ghost.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(${up ? -100 : 100}%)`, opacity: .2 }], t).onfinish = () => ghost.remove();
  }, [value]);
  return (
    <span ref={box} className={`inline-grid overflow-hidden tabular-nums ${className}`}>
      <span ref={cur} style={{ gridArea: '1 / 1' }}>{value}</span>
    </span>
  );
}

/** مؤشر تحميل: ثلاث نقاط تقفز بلون الزر */
export function Dots({ label = 'جارٍ التحميل' }: { label?: string }) {
  return (
    <span role="status" aria-label={label} className="loading-dots inline-flex items-center gap-1">
      <i /><i /><i />
    </span>
  );
}

/** زر نسخ: أيقونة الحافظة تتحول لعلامة ✓ مرسومة */
export function CopyButton({ value, className = 'btn-ghost', label = 'نسخ' }: { value: string; className?: string; label?: string }) {
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    try { await navigator.clipboard.writeText(value); } catch { return; }
    setDone(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDone(false), 1600);
  }
  return (
    <button type="button" onClick={copy} data-done={done || undefined} className={`copy-btn ${className}`}>
      <span className="copy-icon" aria-hidden="true">
        <svg className="clip" viewBox="0 0 20 20"><rect x="6.5" y="6.5" width="10" height="10" rx="2.5" /><path d="M13.5 6.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v7A1.5 1.5 0 0 0 5 13.5h1.5" /></svg>
        <svg className="check" viewBox="0 0 20 20"><path d="M4.5 10.5l3.5 3.5 7.5-8" /></svg>
      </span>
      <span aria-live="polite">{done ? 'تم النسخ' : label}</span>
    </button>
  );
}
