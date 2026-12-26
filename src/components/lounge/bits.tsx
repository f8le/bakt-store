'use client';
import { useEffect, useState } from 'react';
import { level, rankOf, type Badge } from '@/lib/lounge';

export function BadgeTag({ badge }: { badge: Badge }) {
  if (!badge) return null;
  const [t, c] = { team: ['فريق بكت', 'bg-brand text-brand-ink'], vip: ['VIP', 'bg-[#ffd15c] text-[#2a1c00]'], customer: ['✅ عميل', 'bg-brand/15 text-accent'] }[badge];
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold leading-4 ${c}`}>{t}</span>;
}
export function Name({ name, xp, className = '' }: { name: string; xp: number; className?: string }) {
  const r = rankOf(level(xp)).key;
  return <bdi className={`truncate pb-0.5 font-bold ${r === 'legend' ? 'lounge-legend' : r === 'pro' ? 'text-accent' : ''} ${className}`}>{name}</bdi>;
}
export function useNow(ms = 250) {
  const [n, set] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => set(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return n;
}
/** شريط الوقت المتبقي مع الثواني */
export function TimeBar({ until, total }: { until: number; total: number }) {
  const left = Math.max(0, until - useNow());
  const s = Math.ceil(left / 1000);
  return (
    <div className="flex items-center gap-3" aria-hidden="true">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-200"><div className={`h-full rounded-full transition-[width] duration-300 ease-linear ${s <= 5 ? 'bg-[#ff6b57]' : 'bg-brand'}`} style={{ width: `${Math.min(100, (left / total) * 100)}%` }} /></div>
      <span className="w-6 text-sm font-bold tabular-nums">{s}</span>
    </div>
  );
}
