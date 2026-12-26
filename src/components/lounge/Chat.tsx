'use client';
import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icon';
import { GAMES, REACTIONS, chatRows, level, type Msg } from '@/lib/lounge';
import { BadgeTag, GameIcon, Name } from './bits';
import type { Rival } from './People';
import type { Lounge } from './useLounge';

const time = (at: number) => new Date(at).toLocaleTimeString('ar-SA-u-nu-latn', { hour: 'numeric', minute: '2-digit' });

export default function Chat({ l, rival }: { l: Lounge; rival: (r: Rival) => void }) {
  const { msgs, me, act } = l;
  const [open, setOpen] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [wait, setWait] = useState(false);
  const [below, setBelow] = useState(false);
  const [reply, setReply] = useState<Msg | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null), stick = useRef(true);
  const rows = useMemo(() => chatRows(msgs), [msgs]), last = rows.at(-1)?.m.id;

  useLayoutEffect(() => { const b = box.current; if (b && stick.current) b.scrollTop = b.scrollHeight; else if (b) setBelow(true); }, [last]);
  useLayoutEffect(() => { const b = box.current; if (b && stick.current) b.scrollTop = b.scrollHeight; }, [rows]);          // تفاعل وصل على آخر رسالة
  useEffect(() => { const b = box.current; if (!b) return; const o = new ResizeObserver(() => { if (stick.current) b.scrollTop = b.scrollHeight; }); o.observe(b); return () => o.disconnect(); }, []);
  const down = () => { const b = box.current; if (b) b.scrollTop = b.scrollHeight; };
  const run = useCallback(async (fn: string, args: Record<string, unknown>) => { setErr(null); setErr(await act(fn, args)); }, [act]);
  const answer = useCallback((m: Msg) => { setReply(m); setOpen(null); field.current?.focus(); }, []);
  const jump = useCallback((id: number) => {
    const el = box.current?.querySelector<HTMLElement>(`[data-m="${id}"]`); if (!el) return;
    stick.current = false; el.scrollIntoView({ block: 'center' }); el.classList.remove('lounge-flash'); void el.offsetWidth; el.classList.add('lounge-flash');
  }, []);
  const toggle = useCallback((id: number) => setOpen((o) => (o === id ? null : id)), []);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const b = text.trim(); if (!b || wait) return;
    setWait(true); setErr(null); stick.current = true;
    const bad = await act('say', { p_body: b, p_reply: reply?.id ?? null });
    if (bad) { setErr(bad); setWait(false); return; }
    setText(''); setReply(null); setTimeout(() => setWait(false), 3000);                    // نفس حد الخادم
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <p className="flex items-start gap-2 border-b border-neutral-200 bg-neutral-50 px-4 py-2 text-xs leading-5 text-neutral-600"><Icon name="warning" className="mt-0.5 h-4 w-4 shrink-0 text-accent" />لحماية حسابك، لا تشارك رقم طلبك أو إيميلك أو أكوادك هنا.</p>
      <div className="relative min-h-0 flex-1">
        <div ref={box} onScroll={(e) => { const b = e.currentTarget; stick.current = b.scrollHeight - b.scrollTop - b.clientHeight < 60; if (stick.current) setBelow(false); }} className="lounge-scroll h-full overflow-y-auto px-3.5 pb-4" role="log" aria-label="رسائل الاستراحة">
          {rows.length === 0 && me && <p className="py-16 text-center text-sm leading-7 text-neutral-500">الاستراحة هادية الحين.<br />ابدأ بالسلام، أو أرسل تحدي من تبويب الألعاب.</p>}
          {rows.map(({ m, first, last, day }) => <Fragment key={m.id}>{day && <p className="mt-4 text-center text-xs text-neutral-500">{day}</p>}<Row m={m} first={first} last={last} mine={m.by === me?.id} myId={me?.id} owner={!!me?.owner} open={open === m.id} toggle={toggle} run={run} answer={answer} jump={jump} rival={rival} /></Fragment>)}
        </div>
        {below && <button type="button" onClick={down} className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-brand px-4 py-2 text-xs font-bold text-brand-ink shadow-lg shadow-black/50"><Icon name="arrow-down" className="h-4 w-4" />رسائل جديدة</button>}
      </div>
      <form onSubmit={send} className="border-t border-neutral-200 p-3">
        {err && <p role="alert" className="pb-2 text-sm text-red-700">{err}</p>}
        {reply && (
          <div className="mb-2 flex items-center gap-2 rounded-xl border-s-4 border-brand bg-neutral-100 py-1 ps-3 text-sm">
            <span className="min-w-0 flex-1 leading-5"><span className="block text-xs text-accent">ترد على <bdi className="font-bold">{reply.name}</bdi></span><span className="block truncate pb-0.5 text-neutral-600" dir="auto">{reply.body}</span></span>
            <button type="button" onClick={() => setReply(null)} aria-label="إلغاء الرد" className="grid h-10 w-10 shrink-0 place-items-center text-neutral-500"><Icon name="x" className="h-4 w-4" /></button>
          </div>
        )}
        <div className="flex gap-2">
          <input ref={field} value={text} onChange={(e) => setText(e.target.value)} maxLength={200} enterKeyHint="send" autoComplete="off" aria-label="رسالتك" placeholder="اكتب رسالتك" className="h-12 min-w-0 flex-1 rounded-xl border border-neutral-300 bg-page px-4 text-base outline-none placeholder:text-neutral-400 focus:border-brand" />
          <button disabled={wait || !text.trim()} aria-label="إرسال" className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand text-brand-ink transition hover:bg-brand-dark disabled:opacity-40"><Icon name="paper-plane-right" className="h-5 w-5 -scale-x-100" /></button>
        </div>
      </form>
    </div>
  );
}

/** حدث في وسط الشات: نتيجة لعبة، تسليم، جائزة */
const Event = ({ children, strong }: { children: React.ReactNode; strong?: boolean }) => <p className={`mx-auto mt-4 w-fit max-w-full rounded-2xl px-4 py-1.5 text-center text-[13px] leading-6 ${strong ? 'bg-brand/10 font-medium text-accent' : 'bg-neutral-100 text-neutral-600'}`}>{children}</p>;
const B = ({ children }: { children: React.ReactNode }) => <bdi className="font-bold text-neutral-900">{children}</bdi>;

function Challenge({ m, mine, myId, run }: { m: Msg; mine: boolean; myId?: string; run: Run }) {
  const c = m.match!, game = GAMES[c.game].name;
  if (c.status === 'done') return c.winner ? <Event>🏆 <B>{c.winner}</B> فاز على <B>{c.winner === c.p2 ? m.name : c.p2}</B> في {game}</Event> : <Event>🤝 تعادل <B>{m.name}</B> و<B>{c.p2}</B> في {game}</Event>;
  if (c.status === 'playing') return <Event><B>{m.name}</B> يلعب {game} مع <B>{c.p2}</B> الحين</Event>;
  return (
    <div className="mx-auto mt-4 flex w-full max-w-sm items-center gap-3 rounded-2xl border border-brand/50 bg-surface p-3 text-sm leading-6">
      <GameIcon g={c.game} size={44} />
      <span className="min-w-0 flex-1">{mine ? <>تحديك في <b>{game}</b> ينتظر {c.to ? <B>{c.to}</B> : 'أحد يقبله'}</> : c.to ? <><B>{m.name}</B> يتحدى <B>{c.to_id === myId ? 'أنت' : c.to}</B> في <b>{game}</b></> : <><B>{m.name}</B>: مين يلعب معي <b>{game}</b>؟</>}</span>
      {!mine && (!c.to_id || c.to_id === myId) && <button type="button" onClick={() => run('accept', { p_match: c.id })} className="h-10 shrink-0 rounded-full bg-brand px-4 font-bold text-brand-ink hover:bg-brand-dark">أقبل التحدي</button>}
    </div>
  );
}

type Run = (fn: string, a: Record<string, unknown>) => void;
/** رسائلي جهة، وغيري جهة. اضغط الرسالة: تفاعل، رد، تحدٍّ */
const Row = memo(function Row({ m, first, last, mine, myId, owner, open, toggle, run, answer, jump, rival }: { m: Msg; first: boolean; last: boolean; mine: boolean; myId?: string; owner: boolean; open: boolean; toggle: (id: number) => void; run: Run; answer: (m: Msg) => void; jump: (id: number) => void; rival: (r: Rival) => void }) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) bar.current?.closest('[data-m]')?.scrollIntoView({ block: 'nearest' }); }, [open]);
  if (m.kind === 'order' || m.kind === 'prize') return <Event strong>{m.body}</Event>;
  if (m.match) return <Challenge m={m} mine={mine} myId={myId} run={run} />;
  const q = m.re_to, forMe = !!q && q.by === myId && !mine, pill = 'flex h-10 items-center gap-1.5 rounded-full border border-neutral-300 bg-surface px-3.5 text-sm font-bold hover:border-brand';
  // الزاوية الحادة من جهة صاحب الرسالة، والمجموعة تبان كتلة وحدة
  const shape = mine ? `rounded-[20px] ${first ? '' : 'rounded-se-md'} ${last ? '' : 'rounded-ee-md'}` : `rounded-[20px] ${first ? '' : 'rounded-ss-md'} ${last ? '' : 'rounded-es-md'}`;
  return (
    <div data-m={m.id} className={`flex gap-2.5 rounded-2xl ${first ? 'mt-4' : 'mt-1'} ${mine ? 'justify-end' : ''}`}>
      {!mine && (first ? <Avatar id={m.avatar} name={m.name} size={34} /> : <span className="w-[34px] shrink-0" />)}
      <div className={`flex min-w-0 max-w-[84%] flex-col ${mine ? 'items-end' : 'items-start'}`}>
        {first && !mine && <div className="mb-1 flex max-w-full items-center gap-1.5 text-[13px]"><Name name={m.name ?? 'زائر'} xp={m.xp} /><span className="shrink-0 text-xs text-neutral-500">مستوى {level(m.xp)}</span><BadgeTag badge={m.badge} /></div>}
        <div onClick={() => { if (!getSelection()?.toString()) toggle(m.id); }} className={`relative min-w-0 max-w-full cursor-pointer border px-3.5 py-2 text-base leading-7 ${shape} ${mine ? 'border-transparent bg-brand/25' : forMe ? 'border-brand bg-surface' : 'border-neutral-200 bg-surface'} ${open ? 'outline-2 outline-offset-1 outline-brand' : ''}`}>
          {q && <button type="button" onClick={(e) => { e.stopPropagation(); jump(q.id); }} className="mb-1 block w-full rounded-lg border-s-[3px] border-brand bg-neutral-900/5 px-2.5 py-1 text-start text-[13px] leading-5"><bdi className="font-bold text-accent">{q.by === myId ? 'أنت' : q.name}</bdi><span className="line-clamp-1 break-all text-neutral-600" dir="auto">{q.body ?? 'رسالة محذوفة'}</span></button>}
          <div className="flex flex-wrap items-end gap-x-3"><p dir="auto" className="min-w-0 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{m.body}</p>{last && <time className="ms-auto text-[11px] leading-6 text-neutral-500">{time(m.at)}</time>}</div>
          <button type="button" onClick={(e) => { e.stopPropagation(); toggle(m.id); }} aria-expanded={open} aria-label={`خيارات رسالة ${m.name}`} className="sr-only" />
        </div>
        {m.re && !open && <div className="-mt-1.5 flex flex-wrap gap-1 px-2">{REACTIONS.filter((e) => m.re?.[e]).map((e) => <button key={e} type="button" aria-pressed={!!m.my?.includes(e)} aria-label={`تفاعل ${e}`} onClick={() => run('react', { p_message: m.id, p_emoji: e })} className={`relative flex h-7 items-center gap-1 rounded-full border px-2 text-[13px] ${m.my?.includes(e) ? 'border-brand bg-page text-accent' : 'border-neutral-200 bg-page'}`}>{e}<span className="text-xs tabular-nums">{m.re![e]}</span></button>)}</div>}
        {open && (
          <div ref={bar} className={`lounge-pop mt-1.5 flex flex-wrap items-center gap-1.5 pb-1 ${mine ? 'justify-end' : ''}`}>
            <div className="flex rounded-full border border-neutral-300 bg-surface px-1">{REACTIONS.map((e) => <button key={e} type="button" aria-pressed={!!m.my?.includes(e)} aria-label={`تفاعل ${e}`} onClick={() => { run('react', { p_message: m.id, p_emoji: e }); toggle(m.id); }} className={`grid h-10 w-10 place-items-center rounded-full text-xl ${m.my?.includes(e) ? 'bg-brand/25' : 'hover:bg-neutral-100'}`}>{e}</button>)}</div>
            <button type="button" onClick={() => answer(m)} aria-label={`رد على ${m.name}`} className={pill}><Icon name="arrow-bend-up-left" className="h-4 w-4 -scale-x-100 text-accent" />رد</button>
            {!mine && m.by && <button type="button" onClick={() => rival({ id: m.by!, name: m.name!, avatar: m.avatar })} className={pill}><Icon name="sword" className="h-4 w-4 text-accent" />تحدّاه</button>}
            {owner && <OwnerTools m={m} run={run} done={() => toggle(m.id)} />}
          </div>
        )}
      </div>
    </div>
  );
});

function OwnerTools({ m, run, done }: { m: Msg; run: (fn: string, a: Record<string, unknown>) => void; done: () => void }) {
  const [sure, setSure] = useState(false);
  const c = 'flex h-9 items-center gap-1 rounded-full border border-neutral-300 px-3 text-xs text-red-700 hover:border-red-700';
  return (
    <>
      <button type="button" className={c} onClick={() => { run('moderate', { p_message: m.id }); done(); }}><Icon name="trash" className="h-4 w-4" />حذف</button>
      {m.badge !== 'team' && <button type="button" className={c} onClick={() => { if (!sure) return setSure(true); run('moderate', { p_message: m.id, p_ban: true }); done(); }}><Icon name="prohibit" className="h-4 w-4" />{sure ? 'أكّد الحظر وحذف رسائله' : 'حظر'}</button>}
    </>
  );
}
