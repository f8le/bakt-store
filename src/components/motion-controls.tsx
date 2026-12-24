'use client';
/**
 * أدوات تحكم متحركة — مستوحاة من UI Moments (https://github.com/guanmo-ai/ui-moments) — MIT.
 * منقولة من: Ink Switch · Hold to Confirm · Strength Meter · Step Track · Paper Plane · Bloom Toggle.
 * الأنماط في globals.css تحت «أدوات التحكم المتحركة». كلها تحترم «تقليل الحركة».
 */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { motionOK } from './motion';
import { passwordScore, PASSWORD_LEVELS } from '@/lib/password-strength';

/* ---------------- Ink Switch ---------------- */

/** حركة المفتاح: الحبر ينتشر من المقبض والمقبض ينضغط (RTL: المقبض يبدأ يمينًا) */
export function inkMotion(track: Element | null, on: boolean) {
  if (!track || !motionOK()) return;
  const knob = track.querySelector('.ink-knob');
  const fill = track.querySelector('.ink-fill');
  knob?.animate([{ scale: '1 1' }, { scale: '1.3 .84', offset: .32 }, { scale: '.94 1.06', offset: .68 }, { scale: '1 1' }], { duration: 520, easing: 'cubic-bezier(.3,.7,.4,1)' });
  if (on) {
    fill?.animate([{ clipPath: 'circle(0px at 32px 50%)' }, { clipPath: 'circle(8px at 32px 50%)', offset: .18 }, { clipPath: 'circle(60px at 32px 50%)' }],
      { duration: 640, easing: 'cubic-bezier(.2,.75,.25,1)' });
    track.querySelectorAll('.ink-splash i').forEach((drop, k) => {
      const a = (-60 + k * 60) * Math.PI / 180;
      const x = -Math.cos(a) * (14 + k * 3), y = Math.sin(a) * 9; // نحو اليسار في العربية
      drop.animate([
        { opacity: 1, transform: 'translate(0,0) scale(1)' },
        { opacity: 1, transform: `translate(${x}px, ${y}px) scale(.9)`, offset: .55 },
        { opacity: 0, transform: `translate(${x * 1.25}px, ${y * 1.25}px) scale(0)` },
      ], { duration: 460, delay: 40 + k * 30, easing: 'cubic-bezier(.2,.8,.3,1)' });
    });
  } else {
    fill?.animate([{ clipPath: 'circle(60px at 12px 50%)' }, { clipPath: 'circle(12px at 12px 50%)', offset: .7 }, { clipPath: 'circle(0px at 12px 50%)' }],
      { duration: 460, easing: 'cubic-bezier(.5,0,.3,1)' });
  }
}

/** شكل المفتاح فقط (يُستخدم داخل زر role=switch أو بعد checkbox مخفي) */
export function InkTrack({ on }: { on?: boolean }) {
  return (
    <span className="ink" data-on={on || undefined} aria-hidden="true">
      <span className="ink-fill" /><span className="ink-splash"><i /><i /><i /></span><span className="ink-knob" />
    </span>
  );
}

/** مفتاح تشغيل يعمل داخل النماذج (name/defaultChecked) أو متحكَّمًا به (checked/onChange) */
export function Switch({ label, hint, name, checked, defaultChecked, onChange, disabled, className = '' }: {
  label: ReactNode; hint?: ReactNode; name?: string; checked?: boolean; defaultChecked?: boolean;
  onChange?: (v: boolean) => void; disabled?: boolean; className?: string;
}) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 text-sm ${disabled ? 'cursor-not-allowed opacity-60' : ''} ${className}`}>
      <input type="checkbox" role="switch" name={name} checked={checked} defaultChecked={defaultChecked} disabled={disabled}
        onChange={(e) => { inkMotion(e.currentTarget.nextElementSibling, e.currentTarget.checked); onChange?.(e.currentTarget.checked); }}
        className="ink-input peer sr-only" />
      <InkTrack />
      <span className="pt-0.5">{label}{hint && <span className="mt-0.5 block text-xs text-neutral-500">{hint}</span>}</span>
    </label>
  );
}

/* ---------------- Hold to Confirm ---------------- */

/**
 * زر «اضغط مطوّلًا للتأكيد» بدل نافذة confirm: يمتلئ أثناء الضغط، ويرتجف قرب النهاية، ثم ينفّذ.
 * الإفلات المبكر يُفرغه ويعرض التلميح. يعمل باللمس والفأرة ومفتاحي Space/Enter.
 */
export function HoldButton({ onConfirm, children, hint, tone = 'danger', disabled, className = '', duration = 1100 }: {
  onConfirm: () => void | Promise<void>; children: ReactNode; hint?: string; tone?: 'danger' | 'brand';
  disabled?: boolean; className?: string; duration?: number;
}) {
  const btn = useRef<HTMLButtonElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const t = useRef<{ start: number; timer?: ReturnType<typeof setTimeout>; anims: Animation[] }>({ start: 0, anims: [] });
  const [holding, setHolding] = useState(false);
  const [say, setSay] = useState('');
  const sayTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const id = useId();
  useEffect(() => () => { clearTimeout(t.current.timer); clearTimeout(sayTimer.current); }, []);

  function tell(s: string) { clearTimeout(sayTimer.current); setSay(s); sayTimer.current = setTimeout(() => setSay(''), 2200); }

  function start() {
    if (disabled || holding) return;
    setHolding(true);
    t.current.start = performance.now();
    t.current.anims.forEach((a) => a.cancel());
    if (motionOK()) {
      t.current.anims = [
        fill.current!.animate([{ scale: '0 1' }, { scale: '1 1' }], { duration, easing: 'cubic-bezier(.45,0,.6,1)', fill: 'forwards' }),
        label.current!.animate([{ translate: '0 0' }, { translate: '-.6px 0' }, { translate: '.6px 0' }, { translate: '0 0' }], { duration: 110, iterations: Infinity, delay: duration * .55 }),
      ];
    } else {
      t.current.anims = [fill.current!.animate([{ scale: '1 1' }, { scale: '1 1' }], { duration, fill: 'forwards' })];
    }
    t.current.timer = setTimeout(done, duration);
  }
  function release() {
    if (!t.current.timer) return;
    clearTimeout(t.current.timer); t.current.timer = undefined;
    const early = performance.now() - t.current.start;
    const level = parseFloat(getComputedStyle(fill.current!).scale) || 0;
    t.current.anims.forEach((a) => a.cancel());
    if (motionOK() && level > 0) fill.current!.animate([{ scale: `${level} 1` }, { scale: '0 1' }], { duration: 280, easing: 'cubic-bezier(.3,1.45,.5,1)' });
    setHolding(false);
    if (early < duration) tell(hint ? `استمر بالضغط للتأكيد — ${hint}` : 'استمر بالضغط حتى يمتلئ الزر');
  }
  async function done() {
    t.current.timer = undefined;
    t.current.anims.forEach((a) => a.cancel());
    setHolding(false);
    if (motionOK()) btn.current?.animate([{ scale: '1' }, { scale: '.94' }, { scale: '1' }], { duration: 260, easing: 'ease-out' });
    navigator.vibrate?.(12);
    setSay('');
    await onConfirm();
  }

  return (
    <span className="relative inline-flex">
      <button ref={btn} type="button" disabled={disabled} aria-describedby={id} data-holding={holding || undefined}
        onPointerDown={(e) => { if (e.button === 0) { e.currentTarget.setPointerCapture?.(e.pointerId); start(); } }}
        onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} onBlur={release}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) start(); } }}
        onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') release(); }}
        className={`hold hold-${tone} ${className}`}>
        <span ref={fill} className="hold-fill" aria-hidden="true" />
        <span ref={label} className="hold-label">
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7" /><path d="M10 6.5V10l2.2 1.6" /></svg>
          {children}
        </span>
      </button>
      <span id={id} aria-live="polite" className={`hold-hint ${say ? 'opacity-100' : 'opacity-0'}`}>{say || 'اضغط مطوّلًا للتأكيد'}</span>
    </span>
  );
}

/* ---------------- Strength Meter ---------------- */

const EyeIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path className="lid" d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z" /><circle className="lid" cx="12" cy="12" r="2.8" />
    <path className="slash" d="M4 4l16 16" />
  </svg>
);

/** حقل كلمة مرور بزر إظهار/إخفاء (رمشة)، ومؤشر قوة اختياري بأربع خانات تمتلئ بالتتابع */
export function PasswordField({ name, meter = false, placeholder, autoComplete = 'new-password', minLength, required, id }: {
  name?: string; meter?: boolean; placeholder?: string; autoComplete?: string; minLength?: number; required?: boolean; id?: string;
}) {
  const [show, setShow] = useState(false);
  const [v, setV] = useState('');
  const input = useRef<HTMLInputElement>(null);
  // الحقل غير متحكَّم به ليعمل form.reset() و FormData كالعادة؛ نصفّر المؤشر مع إعادة ضبط النموذج
  useEffect(() => {
    const form = input.current?.form;
    const onReset = () => setV('');
    form?.addEventListener('reset', onReset);
    return () => form?.removeEventListener('reset', onReset);
  }, []);
  const level = passwordScore(v);
  const [word, tone] = PASSWORD_LEVELS[level];
  return (
    <div className="secret space-y-2" style={{ ['--tone' as string]: `var(${tone})` }}>
      <div className="secret-field input flex items-center gap-1 py-0 pe-1.5">
        <input ref={input} id={id} name={name} type={show ? 'text' : 'password'} onInput={(e) => setV(e.currentTarget.value)}
          placeholder={placeholder} autoComplete={autoComplete} minLength={minLength} required={required} dir="ltr"
          className="h-12 min-w-0 flex-1 bg-transparent text-start outline-none placeholder:text-neutral-400" />
        <button type="button" className="secret-eye" aria-pressed={show} aria-label={show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
          onClick={(e) => {
            setShow(!show);
            if (motionOK()) e.currentTarget.querySelectorAll('.lid').forEach((l) => l.animate([{ scale: '1 1' }, { scale: '1 .1' }, { scale: '1 1' }], { duration: 260, easing: 'ease-in-out' }));
          }}><EyeIcon /></button>
      </div>
      {meter && (
        <div aria-live="polite">
          <div className="secret-meter" aria-hidden="true">{[0, 1, 2, 3].map((k) => <i key={k} data-on={k < level || undefined} style={{ ['--n' as string]: k }} />)}</div>
          <p className="mt-1 flex justify-between text-xs text-neutral-500">
            <span>قوة كلمة المرور</span><strong className="secret-word">{v ? word : ''}</strong>
          </p>
        </div>
      )}
    </div>
  );
}

/* ---------------- Step Track ---------------- */

/** شريط مراحل: الخط يمتد حتى المرحلة الحالية والنقطة الحالية تنبض */
export function StepTrack({ steps, current, tone = 'brand' }: { steps: string[]; current: number; tone?: 'brand' | 'danger' }) {
  const f = steps.length > 1 ? Math.max(0, current - 1) / (steps.length - 1) : 1;
  return (
    <div role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={current}
      aria-valuetext={`المرحلة ${current} من ${steps.length}: ${steps[current - 1] ?? ''}`}
      className={`steps steps-${tone}`} style={{ ['--f' as string]: f.toFixed(3) }}>
      <div className="steps-track"><span className="steps-line" />
        {steps.map((s, k) => <i key={s} data-on={k < current || undefined} data-current={k === current - 1 || undefined} />)}
      </div>
      <div className="steps-labels">{steps.map((s, k) => <span key={s} data-on={k < current || undefined}>{s}</span>)}</div>
    </div>
  );
}

/* ---------------- Paper Plane ---------------- */

/** إقلاع الطائرة الورقية من الزر عند نجاح الإرسال (RTL: تطير نحو اليسار) ثم عودتها */
export function flyPlane(btn: Element | null) {
  const plane = btn?.querySelector('.send-plane');
  if (!plane || !motionOK()) return;
  plane.animate([
    { transform: 'scaleX(-1)', opacity: 1 },
    { transform: 'translate(4px, 3px) rotate(-8deg) scaleX(-1)', opacity: 1, offset: .2 },
    { transform: 'translate(-70px, -46px) rotate(14deg) scale(-.5, .5)', opacity: 0 },
  ], { duration: 560, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' });
  setTimeout(() => plane.animate([
    { transform: 'translate(60px, 18px) rotate(-10deg) scale(-.6, .6)', opacity: 0 },
    { transform: 'scaleX(-1)', opacity: 1 },
  ], { duration: 480, easing: 'cubic-bezier(.2,.8,.3,1.15)', fill: 'forwards' }), 1600);
}

export const PlaneIcon = () => (
  <span className="send-plane" aria-hidden="true">
    <svg viewBox="0 0 20 20"><path d="M17.5 2.5 9 11M17.5 2.5 12 17.5l-3-6.5-6.5-3z" /></svg>
  </span>
);

/* ---------------- Bloom Toggle ---------------- */

/** تبديل الوضع: بتلات الشمس تتفتح وتنغلق حول القرص، والقرص يتحول لهلال */
const RAYS = ['M12 2v2', 'm19.07 4.93-1.41 1.41', 'M20 12h2', 'm17.66 17.66 1.41 1.41', 'M12 20v2', 'm6.34 17.66-1.41 1.41', 'M2 12h2', 'm4.93 4.93 1.41 1.41'];
export function BloomIcon() {
  return (
    <svg viewBox="0 0 24 24" className="bar-icon bloom h-6 w-6" aria-hidden="true">
      <path className="moon" d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401" />
      <circle className="disc" cx="12" cy="12" r="4" />
      {RAYS.map((d, i) => <path key={d} className="ray" d={d} style={{ transitionDelay: `${i * 35}ms` }} />)}
    </svg>
  );
}
