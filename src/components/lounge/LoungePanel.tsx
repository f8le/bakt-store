'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icon';
import type { IconName } from '@/lib/icons';
import { GAMES, progress, rankOf, type Duel, type View, xpText } from '@/lib/lounge';
import { BadgeTag, Name } from './bits';
import { play } from '@/lib/sound';
import SoundToggle from '@/components/SoundToggle';
import Chat from './Chat';
import Games, { type GameView } from './Games';
import Moment, { type Cheer } from './Moment';
import People, { type Rival } from './People';
import { Leaderboard, Quests } from './Tabs';
import { useLounge, type Lounge } from './useLounge';

type Tab = 'chat' | 'games' | 'quests' | 'board';
const TABS: { key: Tab; label: string; icon: IconName }[] = [{ key: 'chat', label: 'الشات', icon: 'chats-circle' }, { key: 'games', label: 'الألعاب', icon: 'game-controller' }, { key: 'quests', label: 'التحديات', icon: 'target' }, { key: 'board', label: 'الصدارة', icon: 'trophy' }];

export default function LoungePanel({ onClose, start = 'chat' }: { onClose: () => void; start?: Tab }) {
  const [tab, setTab] = useState<Tab>(start);
  const [people, setPeople] = useState<Rival | 'list' | null>(null);          // قائمة المتصلين، أو اختيار لعبة لشخص محدد
  const [game, setGame] = useState<GameView>(null);
  const view: View = tab === 'games' ? game ?? 'games' : tab;
  const l = useLounge(view);
  const box = useRef<HTMLDivElement>(null);
  const status = l.match?.status, mid = l.match?.id;

  // بدأت المباراة (قَبِل أحد التحدي، أو قبلته من الشات): ننتقل لها
  useEffect(() => { if (status === 'playing') { setPeople(null); setTab('games'); setGame('match'); } }, [status, mid]);
  // لحظات الفوز والخسارة والصدارة، واحدة بعد الثانية
  const [cheers, setCheers] = useState<Cheer[]>([]);
  const cheer = useCallback((c: Cheer) => setCheers((q) => (q.some((x) => x.k === c.k) ? q : [...q, c])), []), next = useCallback(() => setCheers((q) => q.slice(1)), []);
  const was = useRef<{ id?: string; status?: string }>({}), { match, top } = l;
  useEffect(() => {
    const p = was.current; was.current = { id: match?.id, status: match?.status };
    if (!match || p.id !== match.id) return;
    if (match.status === 'playing' && p.status === 'open' && match.side === 1) play('notice');
    if (match.status === 'done' && p.status === 'playing') cheer({ k: match.id, kind: match.result ?? 'draw', title: match.result === 'win' ? 'فزت' : match.result === 'lose' ? 'خسرت هالمرة' : 'تعادل', text: match.xp ? xpText(match.xp, true) : undefined });
  }, [match, cheer]);
  useEffect(() => { if (top) cheer({ k: `r${top.k}`, kind: 'top', rank: top.rank, title: top.rank === 1 ? 'أنت الأول' : `وصلت المركز ${top.rank === 2 ? 'الثاني' : 'الثالث'}`, text: top.rank === 1 ? 'متصدر الاستراحة هالأسبوع' : 'من أول ثلاثة هالأسبوع' }); }, [top, cheer]);
  useEffect(() => { document.documentElement.dataset.lounge = tab; return () => { delete document.documentElement.dataset.lounge; }; }, [tab]);
  const calls = status === 'playing' ? [] : l.msgs.filter((m) => m.match?.status === 'open' && m.match.to_id === l.me?.id);
  // صوت لما يصلك هنا: تحدٍّ جديد في أي تبويب، ورد عليك وأنت في الشات (غيره ينبّه عنه الجرس)
  const call = calls.at(-1)?.id ?? 0, answer = l.msgs.findLast((m) => m.re_to?.by === l.me?.id && m.by !== l.me?.id)?.id ?? 0, heard = useRef<{ call: number; answer: number } | null>(null);
  useEffect(() => {
    if (!l.me) return;
    const h = heard.current; heard.current = { call: Math.max(call, h?.call ?? 0), answer: Math.max(answer, h?.answer ?? 0) };
    if (call > (h?.call ?? 0)) play('challenge'); else if (h && answer > h.answer && tab === 'chat') play('notice');
  }, [call, answer, tab, l.me]);
  const duel = async (g: Duel, to: string) => { l.clearMatch(); const bad = await l.act('duel', { p_game: g, p_to: to }); if (!bad) { setPeople(null); setTab('games'); setGame('match'); } return bad; };
  // جوال: النافذة تملأ الجزء المرئي فقط، فيبقى حقل الكتابة فوق لوحة المفاتيح، والصفحة خلفها لا تتحرك
  useEffect(() => {
    const el = box.current!, vv = window.visualViewport, small = matchMedia('(max-width: 639px)');
    const fit = () => { el.style.height = small.matches && vv ? `${vv.height}px` : ''; el.style.top = small.matches && vv ? `${vv.offsetTop}px` : ''; document.documentElement.style.overflow = small.matches ? 'hidden' : ''; };
    fit(); vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit); small.addEventListener('change', fit);
    el.focus({ preventScroll: true });
    return () => { vv?.removeEventListener('resize', fit); vv?.removeEventListener('scroll', fit); small.removeEventListener('change', fit); document.documentElement.style.overflow = ''; };
  }, []);
  // روابط داخل النافذة (دخول، منتجات) تنقل الصفحة، فنغلقها
  const click = (e: React.MouseEvent) => { if ((e.target as HTMLElement).closest('a')) onClose(); };
  const tabKey = (e: React.KeyboardEvent) => {
    const d = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0; if (!d) return;
    const n = TABS[(TABS.findIndex((t) => t.key === tab) + d + 4) % 4].key; setTab(n); document.getElementById(`lt-${n}`)?.focus();
  };
  return (
    <div ref={box} role="dialog" aria-modal="true" aria-label="الاستراحة" tabIndex={-1} onClick={click} onKeyDown={(e) => { if (e.key === 'Escape') { if (people) setPeople(null); else onClose(); } }}
      className="lounge-panel fixed inset-x-0 top-0 z-50 flex h-dvh flex-col overflow-hidden bg-page outline-none sm:inset-x-auto sm:bottom-6 sm:end-6 sm:top-auto sm:h-[min(680px,calc(100dvh-3rem))] sm:w-[410px] sm:rounded-3xl sm:border sm:border-neutral-200 sm:shadow-2xl sm:shadow-black/60">
      <header className="space-y-3 border-b border-neutral-200 px-4 pb-3 pt-[max(.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3"><h2 className="text-lg font-bold">الاستراحة</h2>{l.online > 0 && !l.blocked && <button type="button" onClick={() => setPeople('list')} className="-my-2 flex h-11 items-center gap-1.5 rounded-full px-2 text-sm text-neutral-600 hover:text-neutral-900"><span className="lounge-dot h-2 w-2 rounded-full" />{l.online} متصل<Icon name="caret-left" className="h-3.5 w-3.5" /></button>}</div>
          <div className="-me-2 flex"><SoundToggle /><button type="button" onClick={onClose} aria-label="إغلاق" className="grid h-11 w-11 place-items-center rounded-full text-neutral-600 hover:text-neutral-900"><Icon name="x" className="h-5 w-5" /></button></div>
        </div>
        {l.me && <Profile l={l} />}
      </header>
      {l.down && <p role="status" className="bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">انقطع الاتصال، نحاول نرجّعه</p>}
      {!l.blocked && !people && calls.map((m) => <Incoming key={m.id} name={m.name!} avatar={m.avatar} game={m.match!.game} yes={() => l.act('accept', { p_match: m.match!.id })} no={() => l.act('leave', { p_match: m.match!.id })} />)}
      {l.blocked ? <p className="grid flex-1 place-items-center p-8 text-center leading-7 text-neutral-600">{l.blocked}. إذا تشوف فيه غلط تواصل معنا.</p>
        : <div role="tabpanel" aria-labelledby={`lt-${tab}`} className="flex min-h-0 flex-1 flex-col">
          {!l.me ? <p className="grid flex-1 place-items-center text-sm text-neutral-500">نجهّز لك مكان…</p>
            : people ? <People l={l} who={people} pick={setPeople} duel={duel} />
            : tab === 'chat' ? <Chat l={l} rival={setPeople} /> : tab === 'games' ? <Games l={l} game={game} setGame={setGame} cheer={cheer} choose={() => setPeople('list')} /> : tab === 'quests' ? <Quests l={l} /> : <Leaderboard l={l} />}
        </div>}
      <div role="tablist" aria-label="أقسام الاستراحة" onKeyDown={tabKey} className="grid grid-cols-4 border-t border-neutral-200 bg-surface pb-[env(safe-area-inset-bottom)]">
        {TABS.map((t) => (
          <button key={t.key} id={`lt-${t.key}`} type="button" role="tab" aria-selected={tab === t.key} tabIndex={tab === t.key ? 0 : -1} onClick={() => { setPeople(null); if (t.key === 'games' && tab === 'games' && status !== 'playing') setGame(null); setTab(t.key); }}
            className={`flex h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium transition ${tab === t.key ? 'text-accent' : 'text-neutral-500 hover:text-neutral-900'}`}><Icon name={t.icon} className="h-6 w-6" />{t.label}</button>
        ))}
      </div>
      {cheers[0] && <Moment key={cheers[0].k} c={cheers[0]} done={next} />}
    </div>
  );
}

function Profile({ l }: { l: Lounge }) {
  const me = l.me!, p = progress(me.xp), r = rankOf(p.level);
  const [edit, setEdit] = useState(false); const [err, setErr] = useState<string | null>(null);
  if (edit) return (
    <form onSubmit={async (e) => { e.preventDefault(); const n = String(new FormData(e.currentTarget).get('name')); const bad = await l.act('rename', { p_name: n }); setErr(bad); if (!bad) setEdit(false); }}>
      <div className="flex gap-2">
        <input name="name" defaultValue={me.name} autoFocus minLength={2} maxLength={20} required aria-label="اسمك في الاستراحة" autoComplete="off" className="h-11 min-w-0 flex-1 rounded-xl border border-neutral-300 bg-surface px-3 text-base outline-none focus:border-brand" />
        <button className="rounded-xl bg-brand px-4 text-sm font-bold text-brand-ink">حفظ</button><button type="button" onClick={() => { setEdit(false); setErr(null); }} className="px-2 text-sm text-neutral-600">إلغاء</button>
      </div>
      {err && <p role="alert" className="pt-2 text-sm text-red-700">{err}</p>}
    </form>
  );
  return (
    <div className="flex items-center gap-3">
      <Avatar id={me.avatar} name={me.name} size={42} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-sm"><Name name={me.name} xp={me.xp} /><button type="button" onClick={() => setEdit(true)} aria-label="تغيير الاسم" className="-my-2 grid h-9 w-9 shrink-0 place-items-center text-neutral-500 hover:text-neutral-900"><Icon name="pencil-simple" className="h-4 w-4" /></button><BadgeTag badge={me.badge} /></div>
        <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-neutral-200" role="progressbar" aria-label={`باقي ${xpText(p.left)} للمستوى ${p.level + 1}`} aria-valuenow={Math.round(p.pct)} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-brand transition-[width] duration-700" style={{ width: `${p.pct}%` }} /></div>
      </div>
      <div className="relative shrink-0 text-end text-xs leading-5"><div className={`font-bold ${r.key === 'legend' ? 'lounge-legend' : ''}`}>{r.name} · {p.level}</div><div className="tabular-nums text-neutral-500">{xpText(me.xp)}</div>
        {l.gain && <span key={l.gain.k} role="status" className="lounge-xp absolute -top-1 end-0 whitespace-nowrap rounded-full bg-brand px-2.5 py-1 font-bold text-brand-ink opacity-0">{xpText(l.gain.n, true)}</span>}</div>
    </div>
  );
}

/** تحدٍّ موجّه لي: يظهر فوق أي تبويب */
function Incoming({ name, avatar, game, yes, no }: { name: string; avatar: string | null; game: Duel; yes: () => Promise<string | null>; no: () => Promise<string | null> }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const run = async (f: () => Promise<string | null>) => { setBusy(true); setErr(await f()); setBusy(false); };
  return (
    <div role="alert" className="lounge-toast border-b border-brand bg-brand/15 px-4 py-3 text-sm">
      <div className="flex items-center gap-3"><Avatar id={avatar} name={name} size={36} /><span className="min-w-0 flex-1 leading-6"><bdi className="font-bold">{name}</bdi> يتحداك في {GAMES[game].name}</span>
        <button type="button" disabled={busy} onClick={() => run(yes)} className="h-10 rounded-full bg-brand px-5 font-bold text-brand-ink hover:bg-brand-dark">أقبل</button><button type="button" disabled={busy} onClick={() => run(no)} className="h-10 px-1 text-neutral-600 hover:text-neutral-900">رفض</button></div>
      {err && <p className="pt-2 text-red-700">{err}</p>}
    </div>
  );
}
