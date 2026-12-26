'use client';
import Link from 'next/link';
import { useState } from 'react';
import { formatSAR } from '@/lib/format';
import { duration, rankStaff, type SortKey, type StaffRow } from '@/lib/staff';
import { StaffAvatar, WorkBadge, seenText } from './StaffBits';

const SORTS: [SortKey, string][] = [['time', 'الوقت'], ['actions', 'الشغل'], ['sales', 'المبيعات']];

export default function StaffList({ rows, now, days }: { rows: StaffRow[]; now: number; days: number }) {
  const [by, setBy] = useState<SortKey>('actions');
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="الترتيب">
        <span className="text-neutral-500">الأعلى في</span>
        {SORTS.map(([k, t]) => <button key={k} type="button" aria-pressed={by === k} onClick={() => setBy(k)}
          className={`rounded-full border px-3.5 py-1.5 transition active:scale-95 ${by === k ? 'border-brand bg-brand font-semibold text-brand-ink' : 'border-neutral-200 bg-surface text-neutral-600'}`}>{t}</button>)}
      </div>
      <ol className="space-y-3">
        {rankStaff(rows, by).map((s, i) => (
          <li key={s.user_id}>
            <Link href={`/admin/staff/${s.user_id}?days=${days}`} className={`card block space-y-3 p-4 transition hover:border-brand/60 ${s.is_active ? '' : 'opacity-60'}`}>
              <div className="flex items-center gap-3">
                {s.is_active && <span className="w-5 shrink-0 text-center text-sm font-bold tabular-nums text-neutral-400">{i + 1}</span>}
                <StaffAvatar s={s} now={now} />
                <div className="min-w-0 flex-1"><div className="truncate pb-1 font-bold leading-normal">{s.full_name || s.email}</div><div className="text-xs text-neutral-500">{seenText(s, now)}</div></div>
                <WorkBadge s={s} />
              </div>
              <dl className="grid grid-cols-[1.2fr_.8fr_1fr_1.5fr] gap-1 border-t border-neutral-200 pt-3 text-center">
                {([['الوقت', duration(s.seconds)], ['عمليات', s.actions], ['طلبات جابها', s.orders], ['مبيعاته', formatSAR(s.revenue)]] as const).map(([t, v]) =>
                  <div key={t} className="flex min-w-0 flex-col-reverse"><dt className="text-[11px] text-neutral-500">{t}</dt><dd className="whitespace-nowrap text-[13px] font-bold tabular-nums sm:text-sm">{v}</dd></div>)}
              </dl>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
