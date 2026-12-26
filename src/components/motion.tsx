'use client';
/**
 * حركات الواجهة — مستوحاة من UI Moments (https://github.com/guanmo-ai/ui-moments) — MIT.
 * منقولة من: Like Burst · Copy Button · Odometer Stepper · Bell Toggle · Pebble Rating · Tide Ring · Code Shake.
 * كلها تحترم «تقليل الحركة»، وتستخدم Web Animations API وCSS بلا مكتبات، وألوانها من توكنز المتجر.
 */
import { useEffect, useRef, useState } from 'react';

export const CART_ADDED_EVENT = 'bakt:cart-added';

/** منحنى الأسطوانة من المعرض */
const REEL = 'cubic-bezier(.25,1.35,.45,1)';

export function motionOK() {
  return typeof window !== 'undefined' && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    && typeof Element.prototype.animate === 'function';
}

/** نبضة القلب (Like Burst): انكماش ثم تكبير ثم استقرار؛ وعند الإلغاء انكماش خفيف */
export function pop(el: Element | null | undefined, on = true, delay = 0) {
  if (!el || !motionOK()) return;
  el.animate(on
    ? [{ scale: '1' }, { scale: '.7' }, { scale: '1.28' }, { scale: '.95' }, { scale: '1' }]
    : [{ scale: '1' }, { scale: '.82' }, { scale: '1' }], { duration: on ? 520 : 240, delay, easing: 'ease-out' });
}

/** ضغطة أيقونات الشريطين: تنكمش ثم ترتد */
export function press(el: Element | null | undefined) {
  if (!el || !motionOK()) return;
  el.animate([{ scale: '1' }, { scale: '.7', offset: .25 }, { scale: '1.22', offset: .6 }, { scale: '1' }], { duration: 420, easing: 'ease-out' });
}

/** Like Burst: حلقة تتسع وثماني شرارات بالتناوب (لون القلب / لون المتجر). طبقة مؤقتة فوق الصفحة لا تمس التخطيط. */
export function heartBurst(el: Element | null) {
  if (!el || !motionOK()) return;
  const r = el.getBoundingClientRect();
  const size = Math.max(r.width, r.height, 40);
  const layer = document.createElement('span');
  layer.setAttribute('aria-hidden', 'true');
  layer.className = 'motion-layer';
  Object.assign(layer.style, { left: `${r.left + r.width / 2}px`, top: `${r.top + r.height / 2}px` });
  const ring = document.createElement('span');
  ring.className = 'burst-ring';
  Object.assign(ring.style, { width: `${size}px`, height: `${size}px`, left: `${-size / 2}px`, top: `${-size / 2}px` });
  layer.append(ring);
  const sparks = Array.from({ length: 8 }, (_, i) => {
    const s = document.createElement('i');
    s.className = i % 2 ? 'burst-spark burst-spark-alt' : 'burst-spark';
    layer.append(s);
    return s;
  });
  document.body.append(layer);
  ring.animate([{ scale: '.4', opacity: .9 }, { scale: '1.55', opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.2,.7,.3,1)' });
  sparks.forEach((s, i) => {
    const a = (i / sparks.length) * Math.PI * 2 + 0.2;
    const dist = size / 2 + (i % 2 ? 14 : 22);
    s.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${Math.cos(a) * dist}px, ${Math.sin(a) * dist}px) scale(.2)`, opacity: 0 },
    ], { duration: 560, delay: 60, easing: 'cubic-bezier(.15,.75,.3,1)' });
  });
  setTimeout(() => layer.remove(), 720);
}

/** Bell Toggle: أرجحة متخامدة (للسلة عند إضافة منتج) */
export function swing(el: Element | null | undefined) {
  if (!el || !motionOK()) return;
  el.animate([0, 18, -15, 11, -7, 3, 0].map((d) => ({ rotate: `${d}deg` })), { duration: 760, easing: 'ease-out' });
}

/** Code Shake: هزّة أفقية متخامدة وإطار أحمر مؤقت للحقل الخاطئ */
export function shake(el: Element | null | undefined) {
  if (!el) return;
  el.classList.add('field-error');
  setTimeout(() => el.classList.remove('field-error'), 1400);
  if (!motionOK()) return;
  el.animate([{ translate: '0 0' }, { translate: '-9px 0' }, { translate: '8px 0' }, { translate: '-6px 0' }, { translate: '4px 0' }, { translate: '0 0' }], { duration: 420, easing: 'ease-out' });
}

/** Pebble Rating: العناصر حتى المختارة تقفز وتنضغط واحدة تلو الأخرى */
export function hop(els: Iterable<Element>, upTo: number) {
  if (!motionOK()) return;
  let k = 0;
  for (const el of els) {
    if (k >= upTo) break;
    el.animate([{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-7px) scale(1.12, .9)' }, { transform: 'none' }],
      { duration: 380, delay: k * 45, easing: 'cubic-bezier(.3,.7,.4,1.4)' });
    k++;
  }
}

/** Odometer: رقم يتدحرج لأعلى عند الزيادة ولأسفل عند النقصان، داخل أسطوانة بحواف متلاشية */
export function RollingNumber({ value, className = '' }: { value: number; className?: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const cur = useRef<HTMLSpanElement>(null);
  const prev = useRef(value);
  useEffect(() => {
    const old = prev.current;
    prev.current = value;
    if (old === value || !box.current || !cur.current || !motionOK()) return;
    const up = value > old;
    box.current.querySelectorAll('[data-ghost]').forEach((g) => g.remove()); // ضغطات سريعة: لا تتراكم الأشباح
    const ghost = document.createElement('span');
    ghost.textContent = String(old);
    ghost.dataset.ghost = '';
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.gridArea = '1 / 1';
    box.current.append(ghost);
    const t = { duration: 420, easing: REEL };
    cur.current.animate([{ transform: `translateY(${up ? 100 : -100}%)` }, { transform: 'none' }], t);
    ghost.animate([{ transform: 'none' }, { transform: `translateY(${up ? -100 : 100}%)` }], t).onfinish = () => ghost.remove();
  }, [value]);
  return (
    <span ref={box} className={`reel inline-grid tabular-nums ${className}`}>
      <span ref={cur} style={{ gridArea: '1 / 1' }}>{value}</span>
    </span>
  );
}

/** Odometer Stepper: كبسولة بزرين دائريين ينضغطان، ورقم يتدحرج، ودفعة جانبية عند الحد بدل التعطيل */
export function QtyStepper({ value, onChange, min = 1, max = 5, size = 'md' }:
  { value: number; onChange: (n: number) => void; min?: number; max?: number; size?: 'sm' | 'md' }) {
  const reel = useRef<HTMLSpanElement>(null);
  function change(delta: number) {
    const next = Math.min(max, Math.max(min, value + delta));
    if (next === value) {
      // RTL: زر الزيادة في جهة النهاية (اليسار)، فالدفعة نحوه
      if (motionOK()) { const x = delta > 0 ? -4 : 4; reel.current?.animate([{ translate: '0 0' }, { translate: `${x}px 0` }, { translate: `${-x / 2}px 0` }, { translate: '0 0' }], { duration: 300, easing: 'ease-out' }); }
      return;
    }
    onChange(next);
  }
  const btn = size === 'sm' ? 'h-8 w-8 text-base' : 'h-10 w-10 text-lg';
  return (
    <div className={`stepper inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-surface p-1 ${size === 'sm' ? '' : 'shadow-sm'}`}>
      <button type="button" aria-label="إنقاص" aria-disabled={value <= min} onClick={() => change(-1)} className={`step ${btn}`}>−</button>
      <span ref={reel} role="spinbutton" tabIndex={0} aria-label="الكمية" aria-valuemin={min} aria-valuemax={max} aria-valuenow={value}
        onKeyDown={(e) => { const d = ({ ArrowUp: 1, ArrowLeft: 1, ArrowDown: -1, ArrowRight: -1 } as Record<string, number>)[e.key]; if (d) { e.preventDefault(); change(d); } }}
        className={`grid place-items-center rounded-md font-bold outline-none focus-visible:ring-2 focus-visible:ring-brand ${size === 'sm' ? 'w-7 text-sm' : 'w-9 text-lg'}`}>
        <RollingNumber value={value} />
      </span>
      <button type="button" aria-label="زيادة" aria-disabled={value >= max} onClick={() => change(1)} className={`step ${btn}`}>+</button>
    </div>
  );
}

/** Tide Ring: قوس يدور ويتمدد ويتقلص مثل المد، بلون الزر */
export function Spinner({ label = 'جارٍ التحميل', className = 'h-5 w-5' }: { label?: string; className?: string }) {
  return (
    <span role="status" aria-label={label} className={`tide-ring relative inline-block ${className}`}>
      <span className="track" aria-hidden="true" /><span className="arc" aria-hidden="true" />
    </span>
  );
}

/** Copy Button: أيقونة الحافظة تنكمش وتُرسم علامة ✓ مكانها */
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
      <span>{done ? 'تم النسخ' : label}</span>
      <span className="sr-only" aria-live="polite">{done ? 'تم نسخ الكود' : ''}</span>
    </button>
  );
}

