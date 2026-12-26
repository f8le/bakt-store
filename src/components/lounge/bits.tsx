'use client';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { GAMES, level, rankOf, type Badge } from '@/lib/lounge';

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

export function GameIcon({ g }: { g: keyof typeof GAMES }) {
  if (g === 'rps') return <span className="text-2xl">✌️</span>;
  if (g === 'xo') return <svg viewBox="0 0 32 20" className="h-6 w-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M3 4l12 12M15 4L3 16" /><circle cx="25" cy="10" r="5.5" /></svg>;
  if (g === 'c4') return <svg viewBox="0 0 36 10" className="h-3 w-10" fill="currentColor" aria-hidden="true">{[5, 14, 23, 32].map((x) => <circle key={x} cx={x} cy="5" r="3.8" />)}</svg>;
  if (g === 'box') return <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M5 5h14v14" /><path d="M5 5v14h14" opacity=".3" />{[[5, 5], [19, 5], [5, 19], [19, 19]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.6" fill="currentColor" />)}</svg>;
  return <Icon name={GAMES[g].icon} className="h-6 w-6" />;
}
