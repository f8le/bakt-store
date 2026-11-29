// مؤشر مراحل الطلب. يعتمد على الأيقونة والنص وليس اللون وحده. current=4 يعني اكتمال كل المراحل
const STEPS = ['الطلب', 'الدفع', 'التأكيد'];

export default function Stepper({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <ol aria-label="مراحل الطلب" className="anim-fade flex items-center">
      {STEPS.map((label, idx) => {
        const n = idx + 1, done = current > n, active = current === n;
        return (
          <li key={label} className="flex flex-1 items-center last:flex-none" aria-current={active ? 'step' : undefined}>
            <span className="flex items-center gap-2">
              <span className={`step-dot grid h-7 w-7 place-items-center rounded-full border text-xs font-bold ${done ? 'border-green-500 bg-green-500 text-canvas' : active ? 'border-glow bg-brand/20 text-link' : 'border-line text-ink-3'}`}>
                {done ? <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg> : n}
              </span>
              <span className={`text-sm ${active || done ? 'text-ink' : 'text-ink-3'}`}>{label}<span className="sr-only">{done ? ' (مكتمل)' : active ? ' (المرحلة الحالية)' : ''}</span></span>
            </span>
            {idx < STEPS.length - 1 && <span aria-hidden="true" className="mx-3 h-px flex-1 bg-line"><span className={`block h-full origin-[var(--tx-origin)] bg-green-500 transition-transform duration-700 ${done ? 'scale-x-100' : 'scale-x-0'}`} /></span>}
          </li>
        );
      })}
    </ol>
  );
}
