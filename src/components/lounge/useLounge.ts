'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { browserClient } from '@/lib/supabase/browser';
import { pingPush } from '@/lib/notices';
import { POLL, guestToken, loungeError, mergeMsgs, risen, weekStart, type Board, type Match, type Me, type Msg, type Quests, type Round, type Sync, type View } from '@/lib/lounge';

const RANK = 'bakt_lounge_rank';
/** مهلة محسوبة بساعة الجهاز من المتبقي الذي أرسله الخادم */
export type Timed<T> = T & { until: number };
const timed = <T extends { left: number }>(x: T): Timed<T> => ({ ...x, until: Date.now() + x.left });

export function useLounge(view: View) {
  const [me, setMe] = useState<Me | null>(null);
  const [online, setOnline] = useState(0);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [match, setMatch] = useState<Timed<Match> | null>(null);
  const [round, setRound] = useState<Timed<Round> | null>(null);
  const [quests, setQuests] = useState<Quests | null>(null);
  const [board, setBoard] = useState<Timed<Board & { left: number }> | null>(null);
  const [down, setDown] = useState(false);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [gain, setGain] = useState<{ n: number; k: number } | null>(null);
  const sb = useRef<ReturnType<typeof browserClient> | null>(null), rev = useRef(0), xp = useRef<number | null>(null), matchId = useRef<string | null>(null);
  const [top, setTop] = useState<{ rank: number; k: number } | null>(null);
  const cur = useRef(view); cur.current = view;
  const poke = useRef<() => void>(() => {});

  const rpc = useCallback(async <T,>(fn: string, args: Record<string, unknown>) => {
    sb.current ??= browserClient();
    const { data, error } = await sb.current.rpc(`lounge_${fn}`, fn === 'moderate' ? args : { p_token: guestToken(localStorage), ...args });
    if (error) throw error;
    return data as T;
  }, []);

  /** هل طلعت لأول ثلاثة هالأسبوع؟ آخر مركز محفوظ في الجهاز، فلا يتكرر الاحتفال */
  const place = useCallback((me: Me, b: Board) => {
    const now = { id: me.id, week: weekStart(), rank: b.rows.find((r) => r.me)?.rank ?? 99 };
    let old = null; try { old = JSON.parse(localStorage.getItem(RANK) ?? 'null'); localStorage.setItem(RANK, JSON.stringify(now)); } catch {}
    if (risen(old, now)) setTop({ rank: now.rank, k: Date.now() });
  }, []);

  useEffect(() => {
    let stop = false, busy = false, again = false, fails = 0, t: ReturnType<typeof setTimeout>;
    const run = async () => {
      clearTimeout(t);
      if (busy) { again = true; return; }
      if (document.visibilityState !== 'visible') return;                 // يُستأنف عند الرجوع للصفحة
      busy = true; again = false; const v = cur.current;
      try {
        const d = await rpc<Sync>('sync', { p_after: rev.current, p_view: v, p_match: matchId.current });
        if (stop) return;
        fails = 0; setDown(false); rev.current = d.rev;
        setMsgs((o) => mergeMsgs(o, d.messages)); setOnline(d.online); setMe(d.me);
        const moved = d.me.xp !== xp.current;
        if (xp.current !== null && d.me.xp > xp.current) setGain({ n: d.me.xp - xp.current, k: Date.now() });
        xp.current = d.me.xp;
        if (d.match) matchId.current = d.match.id;
        setMatch(d.match && timed(d.match));
        if (d.round) setRound(timed(d.round));
        if (d.quests) setQuests(d.quests);
        if (d.board) { setBoard(timed({ ...d.board, left: d.board.ends * 1000 })); place(d.me, d.board); }
        else if (moved && d.me.registered && !d.me.team) void rpc<Sync>('sync', { p_after: d.rev, p_view: 'board', p_match: null }).then((x) => { if (!stop && x.board) place(x.me, x.board); }, () => {});
      } catch (e) {
        if (stop) return;
        const m = (e as { message?: string })?.message;
        if (m === 'lounge_banned') { setBlocked(loungeError(m)); return; }
        if (++fails > 1) setDown(true);
      } finally { busy = false; }
      if (!stop) t = setTimeout(run, again ? 0 : fails ? Math.min(15000, 2000 * fails) : POLL[cur.current]);
    };
    poke.current = run; run();
    const vis = () => { if (document.visibilityState === 'visible') run(); };
    document.addEventListener('visibilitychange', vis);
    return () => { stop = true; clearTimeout(t); document.removeEventListener('visibilitychange', vis); };
  }, [rpc, place]);
  useEffect(() => { poke.current(); }, [view]);

  /** ينفّذ ثم يحدّث فورًا. يعيد رسالة الخطأ أو null */
  const act = useCallback(async (fn: string, args: Record<string, unknown> = {}): Promise<string | null> => {
    try { await rpc(fn, args); poke.current(); if (args.p_reply || args.p_to || fn === 'accept') pingPush(); return null; } catch (e) { poke.current(); return loungeError((e as { message?: string })?.message); }
  }, [rpc]);
  const clearMatch = useCallback(() => { matchId.current = null; setMatch(null); }, []);
  return { me, online, msgs, match, round, quests, board, down, blocked, gain, top, act, rpc, clearMatch };
}
export type Lounge = ReturnType<typeof useLounge>;
