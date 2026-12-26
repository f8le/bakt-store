'use client';
import Icon from './Icon';

/** بحث وتصفية فوريان أعلى قوائم الإدارة */
export function ListTools({ q, onQ, f, onF, filters, placeholder }: {
  q: string; onQ: (v: string) => void; f: string; onF: (v: string) => void; filters: [string, string, number][]; placeholder: string;
}) {
  return (
    <div className="space-y-3">
      <div className="relative">
        <Icon name="magnifying-glass" className="pointer-events-none absolute start-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400" />
        <input type="search" value={q} onChange={(e) => onQ(e.target.value)} placeholder={placeholder} aria-label={placeholder} maxLength={60} className="input ps-11!" />
      </div>
      <div className="flex flex-wrap gap-2 text-sm" role="group" aria-label="تصفية">
        {filters.map(([key, label, n]) => (
          <button key={key} type="button" aria-pressed={f === key} onClick={() => onF(key)}
            className={`rounded-full border px-3.5 py-1.5 transition active:scale-95 ${f === key ? 'border-brand bg-brand font-semibold text-brand-ink' : 'border-neutral-200 bg-surface text-neutral-600 hover:border-brand/60'}`}>
            {label} <span className="tabular-nums opacity-70">{n}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function Thumb({ src, name }: { src: string | null; name: string }) {
  return src
    ? <img src={src} alt="" loading="lazy" decoding="async" className="h-14 w-14 shrink-0 rounded-xl bg-neutral-100 object-cover" />
    : <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-brand/15 text-lg font-bold text-accent">{name.slice(0, 1)}</span>;
}
