'use client';
import { useState } from 'react';
import { formatSAR } from '@/lib/format';

type Day = { day: string; revenue: number; orders: number };
const fmtDay = (d: string, long = false) => new Date(d + 'T12:00:00').toLocaleDateString('ar-SA-u-nu-latn', long ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'numeric' });
// أرقام مختصرة للمحور (1.2 ألف)
const short = (h: number) => { const v = h / 100; return v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)} ألف` : String(Math.round(v)); };

/** أعمدة المبيعات اليومية (سلسلة واحدة: العنوان يسمّيها، فلا مفتاح ألوان). تمرير المؤشر/اللمس يُظهر التفاصيل */
export default function SalesChart({ data }: { data: Day[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...data.map((d) => d.revenue), 100);
  const top = niceMax(max);
  const ticks = [0, top / 2, top];
  const n = data.length;
  const labelEvery = n > 14 ? Math.ceil(n / 7) : 1;
  const h = hover !== null ? data[hover] : null;

  return (
    <figure className="space-y-2">
      <div className="relative h-56" onMouseLeave={() => setHover(null)}>
        {/* المحور الصادي والشبكة الخافتة */}
        {ticks.map((t) => (
          <div key={t} className="pointer-events-none absolute inset-x-0 flex items-center gap-2" style={{ bottom: `calc(${(t / top) * 100}% * 0.86 + 1.5rem)` }}>
            <span className="w-12 shrink-0 text-start text-[11px] tabular-nums text-neutral-400">{short(t)}</span>
            <span className="h-px flex-1 bg-neutral-200" />
          </div>
        ))}
        {/* الأعمدة: من اليمين (الأقدم) لليسار (الأحدث) حسب اتجاه الصفحة */}
        <div className="absolute inset-y-0 end-0 start-14 flex items-end gap-[2px] pb-6" role="presentation">
          {data.map((d, i) => (
            <button key={d.day} type="button" aria-label={`${fmtDay(d.day, true)}: ${formatSAR(d.revenue)}، ${d.orders} طلب`}
              onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onClick={() => setHover(i)}
              className="group relative flex h-[86%] flex-1 items-end justify-center focus:outline-none">
              <span className={`bar-grow w-full max-w-7 rounded-t-[4px] transition-opacity ${hover !== null && hover !== i ? 'opacity-40' : ''}`}
                style={{ height: d.revenue ? `max(${(d.revenue / top) * 100}%, 3px)` : '0', background: 'var(--color-chart)', animationDelay: `${Math.round((i / n) * 300)}ms` }} />
              {i % labelEvery === 0 && <span className="absolute -bottom-6 whitespace-nowrap text-[10px] tabular-nums text-neutral-400">{fmtDay(d.day)}</span>}
            </button>
          ))}
        </div>
        {/* التلميح */}
        {h && hover !== null && (
          <div className="pointer-events-none absolute top-0 z-10 rounded-lg border border-neutral-200 bg-surface px-3 py-2 text-xs shadow-lg"
            style={{ insetInlineEnd: `calc(${((n - 1 - hover) / n) * 100}% * 0.92)` }}>
            <div className="font-semibold">{fmtDay(h.day, true)}</div>
            <div className="mt-1 flex items-center gap-2"><span className="h-2 w-2 rounded-sm" style={{ background: 'var(--color-chart)' }} /> {formatSAR(h.revenue)}</div>
            <div className="text-neutral-500">{h.orders} طلب مدفوع</div>
          </div>
        )}
      </div>
      {/* بديل نصي: جدول للقارئات الشاشية */}
      <table className="sr-only"><caption>المبيعات اليومية</caption>
        <thead><tr><th>اليوم</th><th>المبيعات</th><th>الطلبات</th></tr></thead>
        <tbody>{data.map((d) => <tr key={d.day}><td>{fmtDay(d.day, true)}</td><td>{formatSAR(d.revenue)}</td><td>{d.orders}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}

/** حد أعلى مقروء للمحور (1، 2، 5 × 10^n) بالهللة */
function niceMax(v: number) {
  const sar = v / 100; const p = Math.pow(10, Math.floor(Math.log10(sar)));
  const m = [1, 2, 5, 10].find((k) => k * p >= sar) ?? 10;
  return m * p * 100;
}
