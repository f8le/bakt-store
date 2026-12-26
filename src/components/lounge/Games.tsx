'use client';
import { useEffect, useRef, useState } from 'react';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icon';
import { GAMES, MATH_MS, PICKS, xpText, type Duel, type Match, type Round } from '@/lib/lounge';
import { Turn, BoxBoard, FourBoard, MathRace, Memory, type Play } from './Boards';
import { GameIcon, TimeBar } from './bits';
import { play } from '@/lib/sound';
import type { Cheer } from './Moment';
import type { Lounge, Timed } from './useLounge';

export type GameView = 'quiz' | 'type' | 'match' | null;
const SHAPES = ['bg-[#ff5d5d]', 'bg-[#4d9bff]', 'bg-[#ffc145]', 'bg-[#b07cff]'];

export default function Games({ l, game, setGame, choose, cheer }: { l: Lounge; cheer: (c: Cheer) => void; choose: () => void; game: GameView; setGame: (g: GameView) => void }) {
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const act = async (fn: string, a: Record<string, unknown>) => { setBusy(true); setErr(null); const e = await l.act(fn, a); setErr(e); setBusy(false); return !e; };
  const duel = async (g: Duel) => { l.clearMatch(); if (await act('duel', { p_game: g, p_to: null })) setGame('match'); };
  const back = () => { setErr(null); if (game === 'match') l.clearMatch(); setGame(null); };
  const open = l.msgs.filter((m) => m.match?.status === 'open' && m.by !== l.me?.id && !m.match.to_id);
  const live = l.match && (l.match.status === 'open' || l.match.status === 'playing');
  return (
    <div className="lounge-scroll min-h-0 flex-1 overflow-y-auto p-4">
      {game && !(game === 'match' && live) && <button type="button" onClick={back} className="mb-3 flex h-10 items-center gap-1 text-sm text-neutral-600 hover:text-neutral-900"><Icon name="arrow-right" className="h-4 w-4" />كل الألعاب</button>}
      {err && <p role="alert" className="mb-3 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">{err}</p>}
      {game === 'quiz' && (l.round?.kind === 'quiz' ? <Quiz r={l.round} answer={(c) => act('answer', { p_round: l.round!.id, p_choice: c })} /> : <Wait />)}
      {game === 'type' && (l.round?.kind === 'type' ? <Typing key={l.round.id} cheer={cheer} r={l.round} me={l.me?.name} send={async (t) => (await l.rpc<{ ok: boolean }>('answer', { p_round: l.round!.id, p_text: t })).ok} /> : <Wait />)}
      {game === 'match' && (l.match ? <Duelling m={l.match} busy={busy} act={act} again={() => duel(l.match!.game)} /> : <Wait />)}
      {!game && (
        <div className="space-y-3">
          {live && <button type="button" onClick={() => setGame('match')} className="flex w-full items-center justify-between rounded-2xl bg-brand px-4 py-4 font-bold text-brand-ink">ارجع لمباراتك<Icon name="arrow-left" className="h-5 w-5" /></button>}
          <button type="button" onClick={choose} className="flex w-full items-center gap-3 rounded-2xl bg-brand/15 px-4 py-3.5 text-start font-bold transition hover:bg-brand/25"><Icon name="sword" className="h-6 w-6 text-accent" /><span className="flex-1">تحدّى شخص متصل</span><Icon name="caret-left" className="h-4 w-4 text-neutral-500" /></button>
          {open.map((m) => (
            <div key={m.id} className="flex items-center gap-3 rounded-2xl border border-brand/50 bg-brand/10 p-3 text-sm">
              <Avatar id={m.avatar} name={m.name} size={36} /><span className="min-w-0 flex-1 leading-6"><bdi className="font-bold">{m.name}</bdi> يبي أحد يلعب معه {GAMES[m.match!.game].name}</span>
              <button type="button" disabled={busy} onClick={async () => { if (await act('accept', { p_match: m.match!.id })) setGame('match'); }} className="rounded-full bg-brand px-4 py-2 font-bold text-brand-ink">أقبل</button>
            </div>
          ))}
          {(Object.keys(GAMES) as (keyof typeof GAMES)[]).map((k) => {
            const g = GAMES[k], group = k === 'quiz' || k === 'type';
            return (
              <button key={k} type="button" disabled={busy || (!group && !!live)} onClick={() => (group ? setGame(k) : duel(k))} className="flex w-full items-center gap-4 rounded-2xl border border-neutral-200 bg-surface p-4 text-start transition hover:border-brand disabled:opacity-50">
                <GameIcon g={k} />
                <span className="min-w-0 flex-1"><span className="block font-bold">{g.name}</span><span className="block text-sm leading-6 text-neutral-500">{g.about}</span><span className="text-xs font-bold text-accent">{g.xp}</span></span>
                <span className="shrink-0 text-sm font-bold text-accent">{group ? 'العب' : 'أرسل تحدي'}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
const Wait = () => <p className="py-20 text-center text-sm text-neutral-500">لحظة…</p>;

function Quiz({ r, answer }: { r: Timed<Round>; answer: (c: number) => Promise<boolean> }) {
  const [pick, setPick] = useState<{ id: number; c: number } | null>(null);
  const mine = r.mine?.choice ?? (pick?.id === r.id ? pick.c : null);
  const heard = useRef<number | null>(null), ok = r.over ? r.mine?.correct : null;
  useEffect(() => { if (ok != null && heard.current !== r.id) { heard.current = r.id; play(ok ? 'right' : 'wrong'); } }, [ok, r.id]);
  return (
    <div className="space-y-4">
      <TimeBar until={r.until} total={r.over ? 5000 : 15000} />
      <h3 className="py-3 text-center text-xl font-bold leading-9">{r.q}</h3>
      <div className="grid gap-2.5">
        {r.options!.map((o, i) => {
          const right = r.over && i === r.answer, wrong = r.over && mine === i && !right;
          return (
            <button key={i} type="button" disabled={r.over || mine !== null} onClick={async () => { setPick({ id: r.id, c: i }); if (!(await answer(i))) setPick(null); }}
              className={`flex min-h-14 items-center gap-3 rounded-2xl border px-4 py-3 text-start font-medium transition ${right ? 'border-brand bg-brand/20' : wrong ? 'border-[#ff6b57] bg-red-50' : mine === i ? 'border-neutral-900' : 'border-neutral-200 bg-surface'} ${r.over && !right && !wrong ? 'opacity-50' : ''} ${mine === null && !r.over ? 'hover:border-neutral-500' : ''}`}>
              <span className={`h-3.5 w-3.5 shrink-0 rounded ${SHAPES[i]}`} aria-hidden="true" /><span className="flex-1" dir="auto">{o}</span>{right && <Icon name="check" className="h-5 w-5 text-accent" />}{wrong && <Icon name="x" className="h-5 w-5" />}
            </button>
          );
        })}
      </div>
      <p role="status" className="text-center text-sm leading-6 text-neutral-500">
        {!r.over ? (mine !== null ? `انحفظت إجابتك. جاوب ${r.count}` : 'اختر قبل ما يخلص الوقت') : r.mine?.correct ? <b className="text-accent">صح عليك{r.mine.xp ? ` ${xpText(r.mine.xp, true)}` : '. وصلت حد نقاط الأسئلة اليوم'}</b> : r.mine ? 'غلط، الجاية لك' : 'السؤال الجاي بعد شوي'}
      </p>
      <Top r={r} />
    </div>
  );
}
const Top = ({ r }: { r: Round }) => !!r.top?.length && (
  <ol className="space-y-1.5">{r.top.map((t, i) => <li key={i} className="flex items-center gap-3 rounded-xl bg-neutral-50 px-4 py-2 text-sm"><b className="w-4 text-accent">{i + 1}</b><bdi className="flex-1 truncate pb-0.5">{t.name}</bdi><span className="tabular-nums text-neutral-500">{(t.ms / 1000).toFixed(1)} ث</span></li>)}</ol>
);

function Typing({ r, me, send, cheer }: { cheer: (c: Cheer) => void; r: Timed<Round>; me?: string; send: (t: string) => Promise<boolean> }) {
  const [t, setT] = useState(''); const [note, setNote] = useState<string | null>(null); const [won, setWon] = useState(false);
  const inp = useRef<HTMLInputElement>(null);
  useEffect(() => { inp.current?.focus({ preventScroll: true }); }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (!t.trim() || r.over) return; setNote(null);
    try { if (await send(t)) { setWon(true); cheer({ k: `t${r.id}`, kind: 'win', title: 'أنت الأسرع' }); } else setNote('مو مطابقة، راجع الكتابة'); }
    catch (x) { const m = (x as { message?: string }).message; setNote(m === 'lounge_late' ? 'سبقك أحد' : m === 'lounge_fast' ? 'سريع زيادة، اضغط إرسال مرة ثانية' : 'ما انرسلت، جرّب مرة ثانية'); }
  };
  const w = r.top?.[0];
  return (
    <div className="space-y-5">
      <TimeBar until={r.until} total={r.over ? 5000 : 30000} />
      <p className="select-none rounded-2xl border border-neutral-200 bg-surface px-4 py-10 text-center text-3xl font-bold leading-relaxed" onCopy={(e) => e.preventDefault()}>{r.q}</p>
      <form onSubmit={submit} className="flex gap-2">
        <input ref={inp} value={t} onChange={(e) => setT(e.target.value)} onPaste={(e) => e.preventDefault()} readOnly={r.over} autoComplete="off" autoCorrect="off" enterKeyHint="send" aria-label="اكتب العبارة" placeholder="اكتبها هنا" className="h-14 min-w-0 flex-1 rounded-xl border border-neutral-300 bg-page px-4 text-lg outline-none placeholder:text-neutral-400 focus:border-brand" />
        <button disabled={r.over || !t.trim()} className="rounded-xl bg-brand px-5 font-bold text-brand-ink disabled:opacity-40">إرسال</button>
      </form>
      <p role="status" className="text-center leading-7">
        {won || (r.over && r.mine) ? <b className="text-accent">أنت الأسرع{r.mine?.xp ? ` ${xpText(r.mine.xp, true)}` : ''}</b> : r.over ? (w ? <><bdi className="font-bold text-accent">{w.name === me ? 'أنت' : w.name}</bdi> كان الأسرع: {(w.ms / 1000).toFixed(1)} ثانية</> : 'ما كتبها أحد. الجولة الجاية بعد شوي') : <span className="text-sm text-neutral-500">{note ?? 'الهمزات والتشكيل ما تفرق'}</span>}
      </p>
    </div>
  );
}

function Duelling({ m, busy, act, again }: { m: Timed<Match>; busy: boolean; act: (fn: string, a: Record<string, unknown>) => Promise<boolean>; again: () => void }) {
  const leave = () => act('leave', { p_match: m.id });
  if (m.status === 'open') return (
    <div className="space-y-5 py-6 text-center">
      <h3 className="text-xl font-bold">{m.to ? <>تحديك وصل لـ <bdi>{m.to}</bdi></> : 'تحديك وصل للشات'}</h3>
      <p className="text-sm leading-7 text-neutral-500">{m.to ? `ننتظره يقبل تلعبون ${GAMES[m.game].name}.` : `أول واحد يقبل يلعب معك ${GAMES[m.game].name}.`} تقدر ترجع للشات وننقلك أول ما تبدأ.</p>
      <TimeBar until={m.until} total={120000} />
      <button type="button" disabled={busy} onClick={leave} className="h-12 rounded-xl border border-neutral-300 px-6 text-sm font-bold hover:border-neutral-500">إلغاء التحدي</button>
    </div>
  );
  if (m.status === 'cancelled') return <Done title="ما بدأت المباراة" text={m.to && !m.opp ? `${m.to} ما قبل التحدي.` : 'ما لعب أحد في الوقت.'} again={again} busy={busy} />;
  const over = m.status === 'done', move: Play = (i) => act('move', { p_match: m.id, p_move: i });
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-center gap-4 text-sm">
        <span className="flex-1 text-end font-bold">أنت</span>
        {m.game !== 'xo' && m.game !== 'c4' ? <span className="rounded-full bg-neutral-100 px-4 py-1 text-xl font-bold tabular-nums" dir="ltr">{m.opp_score} : {m.my_score}</span> : <span className="text-neutral-500">ضد</span>}
        <span className="flex min-w-0 flex-1 items-center gap-2"><Avatar id={m.opp_avatar} name={m.opp} size={28} /><bdi className="truncate pb-0.5 font-bold">{m.opp}</bdi></span>
      </div>
      {!over && <TimeBar until={m.until} total={m.game === 'math' ? MATH_MS : 25000} />}
      {m.game === 'xo' ? <XoBoard m={m} busy={busy} play={move} /> : m.game === 'c4' ? <FourBoard m={m} busy={busy} play={move} /> : m.game === 'mem' ? <Memory m={m} busy={busy} play={move} />
        : m.game === 'math' ? <MathRace key={m.id} m={m} play={move} /> : m.game === 'box' ? <BoxBoard m={m} busy={busy} play={move} /> : <Rps m={m} busy={busy} play={move} />}
      {over ? <Done title={m.result === 'win' ? 'فزت' : m.result === 'draw' ? 'تعادل' : 'خسرت هالمرة'} win={m.result === 'win'} text={m.xp ? xpText(m.xp, true) : 'بدون نقاط: وصلت حد اليوم، أو لعبت مع نفس الشخص أكثر من 3 مرات، أو من نفس الشبكة.'} again={again} busy={busy} />
        : <button type="button" disabled={busy} onClick={leave} className="mx-auto flex h-11 items-center gap-1.5 px-4 text-sm text-neutral-500 hover:text-neutral-900"><Icon name="sign-out" className="h-4 w-4" />انسحاب</button>}
    </div>
  );
}
const Done = ({ title, text, again, busy, win }: { title: string; text: string; again: () => void; busy: boolean; win?: boolean }) => (
  <div role="status" className="space-y-2 py-2 text-center"><h3 className={`lounge-pop text-2xl font-bold leading-normal ${win ? 'lounge-legend' : ''}`}>{title}</h3><p className="text-sm leading-6 text-neutral-500">{text}</p>
    <button type="button" disabled={busy} onClick={again} className="!mt-4 h-12 rounded-xl bg-brand px-6 font-bold text-brand-ink hover:bg-brand-dark">تحدي جديد</button></div>
);

function XoBoard({ m, busy, play }: { m: Match; busy: boolean; play: (i: number) => void }) {
  const my = m.side === 1 ? 'x' : 'o', on = m.status === 'playing' && m.mine && !busy;
  return (
    <>
      <Turn m={m} />
      <div dir="ltr" className="mx-auto grid w-full max-w-72 grid-cols-3 gap-2">
        {[...m.board].map((c, i) => (
          <button key={i} type="button" disabled={!on || c !== '.'} onClick={() => play(i)} aria-label={`خانة ${i + 1}: ${c === '.' ? 'فاضية' : c === my ? 'لك' : 'للخصم'}`} className="grid aspect-square place-items-center rounded-2xl border border-neutral-200 bg-surface enabled:hover:border-brand">
            {c !== '.' && <svg viewBox="0 0 40 40" className={`lounge-pop h-3/5 w-3/5 ${c === my ? 'text-accent' : 'text-[#ff7d6b]'}`} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" aria-hidden="true">{c === 'x' ? <path d="M8 8l24 24M32 8L8 32" /> : <circle cx="20" cy="20" r="13" />}</svg>}
          </button>
        ))}
      </div>
    </>
  );
}
function Rps({ m, busy, play }: { m: Match; busy: boolean; play: (i: number) => void }) {
  const d = m.last && (m.last[0] - m.last[1] + 3) % 3;
  return (
    <div className="space-y-5 text-center">
      {m.last && <div key={m.rounds} className="lounge-pop flex items-center justify-center gap-6 text-5xl"><span>{PICKS[m.last[0]][0]}</span><span className="text-sm font-bold text-neutral-500">{d === 0 ? 'تعادل' : d === 1 ? 'لك' : 'له'}</span><span>{PICKS[m.last[1]][0]}</span></div>}
      {m.status === 'playing' && <>
        <p role="status" className="text-sm text-neutral-500">{m.my_pick !== null ? `اخترت ${PICKS[m.my_pick][1]}. ننتظر ${m.opp}` : m.opp_ready ? `${m.opp} اختار، باقي أنت` : 'اختر. ما يشوف اختيارك إلا بعد ما يختار'}</p>
        <div className="grid grid-cols-3 gap-2.5">{PICKS.map(([e, n], i) => <button key={n} type="button" disabled={busy || m.my_pick !== null} onClick={() => play(i)} className={`rounded-2xl border bg-surface py-5 ${m.my_pick === i ? 'border-brand bg-brand/15' : 'border-neutral-200 enabled:hover:border-brand disabled:opacity-40'}`}><span className="block text-4xl leading-tight">{e}</span><span className="text-sm font-bold">{n}</span></button>)}</div>
      </>}
    </div>
  );
}
