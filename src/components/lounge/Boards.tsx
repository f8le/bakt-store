'use client';
import { useEffect, useRef, useState } from 'react';
import { FACES, boxLine, type Match } from '@/lib/lounge';
import { useNow } from './bits';
import type { Timed } from './useLounge';

export type Play = (i: number) => Promise<boolean>;
type P = { m: Match; busy: boolean; play: Play };
const OPP = '#ff7d6b';

export const Turn = ({ m }: { m: Match }) => (m.status === 'playing' ? <p role="status" className={`text-center font-bold ${m.mine ? 'text-accent' : 'text-neutral-500'}`}>{m.mine ? 'دورك' : <>دور <bdi>{m.opp}</bdi></>}</p> : null);

/** أربعة تربح: اضغط أي مكان في العمود وينزل القرص */
export function FourBoard({ m, busy, play }: P) {
  const on = m.status === 'playing' && m.mine && !busy, last = m.last as unknown as number | null;
  return (
    <>
      <Turn m={m} />
      <div dir="ltr" className="mx-auto grid w-full max-w-80 grid-cols-7 overflow-hidden rounded-2xl border border-neutral-200 bg-surface p-1.5">
        {Array.from({ length: 7 }, (_, c) => (
          <button key={c} type="button" disabled={!on || m.board[c] !== '.'} onClick={() => play(c)} aria-label={`العمود ${c + 1}`} className="grid gap-1.5 rounded-xl p-[3px] enabled:hover:bg-brand/15">
            {Array.from({ length: 6 }, (_, r) => {
              const i = r * 7 + c, v = m.board[i], mine = v === String(m.side);
              return <span key={r} className="grid aspect-square place-items-center rounded-full bg-neutral-200">{v !== '.' && <span className={`block h-full w-full rounded-full ${last === i ? 'lounge-drop ring-2 ring-neutral-900' : ''} ${mine ? 'bg-brand' : ''}`} style={mine ? undefined : { background: OPP }} />}</span>;
            })}
          </button>
        ))}
      </div>
      <Key opp={m.opp} />
    </>
  );
}
const Key = ({ opp }: { opp: string | null }) => <p className="flex items-center justify-center gap-4 text-sm text-neutral-600"><span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-full bg-brand" />أنت</span><span className="flex min-w-0 items-center gap-1.5"><i className="h-3 w-3 shrink-0 rounded-full" style={{ background: OPP }} /><bdi className="truncate pb-0.5">{opp}</bdi></span></p>;

export function Memory({ m, busy, play }: P) {
  const on = m.status === 'playing' && m.mine && !busy;
  return (
    <>
      <Turn m={m} />
      <div className="mx-auto grid w-full max-w-80 grid-cols-4 gap-2">
        {(m.cards ?? []).map((f, i) => {
          const who = m.board[i], mine = who === String(m.side);
          return (
            <button key={i} type="button" disabled={!on || f !== null} onClick={() => play(i)} aria-label={f === null ? `كرت ${i + 1} مقلوب` : `كرت ${i + 1}: ${FACES[f]}`}
              className={`grid aspect-square place-items-center rounded-2xl border text-3xl leading-none ${who !== '.' ? '' : f !== null ? 'border-neutral-400 bg-surface' : 'border-neutral-200 bg-neutral-200 enabled:bg-brand/25 enabled:hover:border-brand'} ${who !== '.' && mine ? 'border-brand bg-brand/20' : ''}`}
              style={who !== '.' && !mine ? { borderColor: OPP, background: `color-mix(in oklab, ${OPP} 18%, transparent)` } : undefined}>
              {f !== null ? <span key={f} className="lounge-pop">{FACES[f]}</span> : <span className="text-lg font-bold text-neutral-400" aria-hidden="true">؟</span>}
            </button>
          );
        })}
      </div>
      {m.status === 'playing' && <p className="text-center text-sm text-neutral-500">{m.mine ? 'إذا طابقت تلعب مرة ثانية' : 'ركّز على الكروت اللي يفتحها'}</p>}
    </>
  );
}

export function MathRace({ m, play }: { m: Timed<Match>; play: Play }) {
  const [t, setT] = useState(''); const [wait, setWait] = useState(false); const [bad, setBad] = useState(false);
  const inp = useRef<HTMLInputElement>(null), wrong = useRef(m.wrong ?? 0), now = useNow(200);
  const [start] = useState(() => Date.now() + (m.starts ?? 0));
  const n = Math.ceil((start - now) / 1000), on = m.status === 'playing';
  useEffect(() => { inp.current?.focus({ preventScroll: true }); }, [m.q]);
  useEffect(() => { if ((m.wrong ?? 0) > wrong.current) { wrong.current = m.wrong!; setBad(true); setWait(true); const k = setTimeout(() => { setBad(false); setWait(false); }, 1500); return () => clearTimeout(k); } }, [m.wrong]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); const v = t.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).trim(); if (!/^-?\d{1,5}$/.test(v) || wait) return;
    setT(''); setWait(true); await play(Number(v)); setTimeout(() => setWait(false), 500); inp.current?.focus({ preventScroll: true });
  };
  if (!on) return null;
  return (
    <div className="space-y-5 text-center">
      {m.q ? <p key={m.q} dir="ltr" className="lounge-pop rounded-2xl border border-neutral-200 bg-surface py-8 text-5xl font-bold tabular-nums">{m.q}</p>
        : <p role="status" className="rounded-2xl border border-neutral-200 bg-surface py-8 text-5xl font-bold tabular-nums text-accent">{n > 0 ? n : 'يلا'}</p>}
      <form onSubmit={submit} className="flex gap-2">
        <input ref={inp} value={t} onChange={(e) => setT(e.target.value)} inputMode="numeric" autoComplete="off" enterKeyHint="send" maxLength={5} aria-label="الجواب" placeholder="الجواب" dir="ltr" className={`h-14 min-w-0 flex-1 rounded-xl border bg-page px-4 text-center text-2xl font-bold outline-none placeholder:text-lg placeholder:font-normal placeholder:text-neutral-400 focus:border-brand ${bad ? 'border-red-700' : 'border-neutral-300'}`} />
        <button disabled={!m.q || !t.trim() || wait} className="rounded-xl bg-brand px-5 font-bold text-brand-ink disabled:opacity-40">جاوب</button>
      </form>
      <p role="status" className={`text-sm ${bad ? 'text-red-700' : 'text-neutral-500'}`}>{bad ? 'غلط، جرّب مرة ثانية' : 'أول من يوصل 5 يفوز'}</p>
    </div>
  );
}

const at = (n: number) => 14 + n * 72;
/** المربعات: مساحة الضغط أعرض من الخط ليسهل لمسها */
export function BoxBoard({ m, busy, play }: P) {
  const on = m.status === 'playing' && m.mine && !busy, my = String(m.side), color = (v: string) => (v === my ? 'var(--color-brand)' : OPP), last = m.last as unknown as number | null;
  return (
    <>
      <Turn m={m} />
      <svg viewBox="0 0 244 244" className="mx-auto block w-full max-w-80 touch-manipulation" role="group" aria-label="لوحة المربعات">
        {[...m.board.slice(24)].map((v, i) => v !== '.' && <rect key={i} className="lounge-pop [transform-box:fill-box] [transform-origin:center]" x={at(i % 3) + 7} y={at(Math.floor(i / 3)) + 7} width="58" height="58" rx="10" fill={color(v)} opacity=".35" />)}
        {[...m.board.slice(0, 24)].map((v, i) => {
          const { r, c, h } = boxLine(i), x = at(c), y = at(r), x2 = h ? at(c + 1) : x, y2 = h ? y : at(r + 1), free = v === '.';
          const tap = () => { if (on && free) void play(i); };
          return (
            <g key={i} role="button" tabIndex={on && free ? 0 : -1} aria-disabled={!on || !free} aria-label={`خط ${h ? 'أفقي' : 'عمودي'}، صف ${r + 1} عمود ${c + 1}${free ? '' : v === my ? '، لك' : '، للخصم'}`} onClick={tap} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } }} className={`group outline-none ${on && free ? 'cursor-pointer' : ''}`}>
              <line x1={x} y1={y} x2={x2} y2={y2} stroke={free ? 'var(--color-neutral-300)' : color(v)} strokeWidth={free ? 4 : last === i ? 10 : 7} strokeLinecap="round" className={on && free ? 'group-hover:stroke-brand group-focus-visible:stroke-brand' : ''} />
              <rect x={h ? x + 10 : x - 20} y={h ? y - 20 : y + 10} width={h ? 52 : 40} height={h ? 40 : 52} fill="transparent" />
            </g>
          );
        })}
        {Array.from({ length: 16 }, (_, i) => <circle key={i} cx={at(i % 4)} cy={at(Math.floor(i / 4))} r="6" fill="var(--color-neutral-900)" pointerEvents="none" />)}
      </svg>
      <Key opp={m.opp} />
    </>
  );
}
