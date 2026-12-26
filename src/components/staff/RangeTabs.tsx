import Link from 'next/link';
import RangeLabel from '../RangeLabel';

const RANGES: [number, string][] = [[1, 'اليوم'], [7, '7 أيام'], [30, '30 يوم']];
export const rangeOf = (v: string | undefined) => (v === '1' ? 1 : v === '30' ? 30 : 7);
export function RangeTabs({ base, days }: { base: string; days: number }) {
  return (
    <div className="flex w-fit rounded-lg border border-neutral-200 bg-surface p-0.5 text-sm" role="group" aria-label="الفترة">
      {RANGES.map(([d, t]) => <Link key={d} href={`${base}?days=${d}`} aria-current={days === d ? 'true' : undefined}
        className={`rounded-md px-3.5 py-1.5 ${days === d ? 'bg-brand font-semibold text-brand-ink' : 'text-neutral-500'}`}><RangeLabel>{t}</RangeLabel></Link>)}
    </div>
  );
}
