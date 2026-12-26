'use client';
import { useEffect, useState } from 'react';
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

/** رسمة لكل لعبة على 48×48، بلون يميزها */
const ART: Record<keyof typeof GAMES, [color: string, art: React.ReactNode]> = {
  quiz: ['#7c5cff', <><path d="M10 9h28a5 5 0 0 1 5 5v16a5 5 0 0 1-5 5H25l-8 7v-7h-7a5 5 0 0 1-5-5V14a5 5 0 0 1 5-5z" fill="#fff"/><path d="M27 12l-9 12h6l-3 8 10-12h-6z" fill="#7c5cff"/></>],
  type: ['#0ea5e9', <><rect x="4" y="13" width="40" height="24" rx="5" fill="#fff"/><rect x="9" y="17" width="5" height="5" rx="1.4" fill="#bfe6fa"/><rect x="16.5" y="17" width="5" height="5" rx="1.4" fill="#0ea5e9"/><rect x="24" y="17" width="5" height="5" rx="1.4" fill="#bfe6fa"/><rect x="31.5" y="17" width="5" height="5" rx="1.4" fill="#bfe6fa"/><rect x="9" y="24" width="5" height="5" rx="1.4" fill="#bfe6fa"/><rect x="16.5" y="24" width="5" height="5" rx="1.4" fill="#bfe6fa"/><rect x="24" y="24" width="5" height="5" rx="1.4" fill="#bfe6fa"/><rect x="31.5" y="24" width="5" height="5" rx="1.4" fill="#0ea5e9"/><rect x="13" y="31" width="22" height="3.4" rx="1.7" fill="#bfe6fa"/></>],
  xo: ['#f43f5e', <><g stroke="#fff" strokeOpacity=".45" strokeWidth="2.4" strokeLinecap="round"><path d="M18 7v34M30 7v34M7 18h34M7 30h34"/></g><g fill="none" strokeWidth="3.6" strokeLinecap="round"><path stroke="#fff" d="M9 9l6 6M15 9l-6 6M21 21l6 6M27 21l-6 6M33 33l6 6M39 33l-6 6"/><circle stroke="#ffd9df" cx="36" cy="12" r="3.4"/><circle stroke="#ffd9df" cx="12" cy="36" r="3.4"/></g></>],
  rps: ['#f59e0b', <><g transform="rotate(8 24 26)"><rect x="15" y="5" width="7" height="24" rx="3.5" fill="#fff" transform="rotate(-14 18 28)"/><rect x="25" y="5" width="7" height="24" rx="3.5" fill="#fff" transform="rotate(14 28 28)"/><rect x="13" y="23" width="22" height="19" rx="8" fill="#fff"/><path d="M14 31h12a3.5 3.5 0 0 1 0 7h-5" fill="none" stroke="#f59e0b" strokeWidth="2.6" strokeLinecap="round"/><path d="M29 25v6M33 26v5" stroke="#f59e0b" strokeWidth="2.2" strokeLinecap="round"/></g></>],
  c4: ['#2563eb', <><rect x="4" y="7" width="40" height="34" rx="6" fill="#fff"/><circle cx="12" cy="14" r="3.2" fill="#c3d4fb"/><circle cx="20" cy="14" r="3.2" fill="#c3d4fb"/><circle cx="28" cy="14" r="3.2" fill="#ff5a4f"/><circle cx="36" cy="14" r="3.2" fill="#c3d4fb"/><circle cx="12" cy="24" r="3.2" fill="#c3d4fb"/><circle cx="20" cy="24" r="3.2" fill="#ff5a4f"/><circle cx="28" cy="24" r="3.2" fill="#ff5a4f"/><circle cx="36" cy="24" r="3.2" fill="#c3d4fb"/><circle cx="12" cy="34" r="3.2" fill="#ff5a4f"/><circle cx="20" cy="34" r="3.2" fill="#ff5a4f"/><circle cx="28" cy="34" r="3.2" fill="#c3d4fb"/><circle cx="36" cy="34" r="3.2" fill="#c3d4fb"/></>],
  mem: ['#db2777', <><rect x="6" y="10" width="21" height="29" rx="4.5" fill="#fff" fillOpacity=".5" transform="rotate(-9 16 25)"/><rect x="20" y="9" width="22" height="30" rx="4.5" fill="#fff" transform="rotate(8 31 24)"/><path d="M31.5 16.5l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4-3.9-3.8 5.4-.8z" fill="#db2777" transform="rotate(8 31 24)"/></>],
  math: ['#0d9488', <><rect x="8" y="4" width="32" height="40" rx="6" fill="#fff"/><rect x="13" y="9" width="22" height="9" rx="2.4" fill="#b5dfda"/><rect x="13" y="22" width="6" height="5.4" rx="1.6" fill="#b5dfda"/><rect x="21" y="22" width="6" height="5.4" rx="1.6" fill="#b5dfda"/><rect x="29" y="22" width="6" height="5.4" rx="1.6" fill="#0d9488"/><rect x="13" y="29.4" width="6" height="5.4" rx="1.6" fill="#b5dfda"/><rect x="21" y="29.4" width="6" height="5.4" rx="1.6" fill="#b5dfda"/><rect x="29" y="29.4" width="6" height="5.4" rx="1.6" fill="#0d9488"/><rect x="13" y="36" width="6" height="5.4" rx="1.6" fill="#b5dfda"/><rect x="21" y="36" width="6" height="5.4" rx="1.6" fill="#b5dfda"/><rect x="29" y="36" width="6" height="5.4" rx="1.6" fill="#0d9488"/></>],
  box: ['#ea580c', <><rect x="11" y="11" width="13" height="13" fill="#ffd9b8"/><g stroke="#fff" strokeWidth="3" strokeLinecap="round"><path d="M11 11h26M11 11v26M24 11v13M11 24h26"/></g><circle cx="11" cy="11" r="3.3" fill="#fff"/><circle cx="11" cy="24" r="3.3" fill="#fff"/><circle cx="11" cy="37" r="3.3" fill="#fff"/><circle cx="24" cy="11" r="3.3" fill="#fff"/><circle cx="24" cy="24" r="3.3" fill="#fff"/><circle cx="24" cy="37" r="3.3" fill="#fff"/><circle cx="37" cy="11" r="3.3" fill="#fff"/><circle cx="37" cy="24" r="3.3" fill="#fff"/><circle cx="37" cy="37" r="3.3" fill="#fff"/></>],
};
export function GameIcon({ g, size = 52 }: { g: keyof typeof GAMES; size?: number }) {
  const [c, art] = ART[g];
  return <span aria-hidden="true" className="grid shrink-0 place-items-center" style={{ width: size, height: size, borderRadius: size * .28, background: `linear-gradient(145deg, color-mix(in oklab, ${c} 82%, #fff), ${c})` }}><svg viewBox="0 0 48 48" width={size * .72} height={size * .72}>{art}</svg></span>;
}
