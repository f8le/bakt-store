'use client';
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icon';
import { GAMES, REACTIONS, level, type Msg } from '@/lib/lounge';
import { BadgeTag, Name } from './bits';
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
  const last = msgs.at(-1)?.id;

  useLayoutEffect(() => { const b = box.current; if (b && stick.current) b.scrollTop = b.scrollHeight; else if (b) setBelow(true); }, [last]);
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
        <div ref={box} onScroll={(e) => { const b = e.currentTarget; stick.current = b.scrollHeight - b.scrollTop - b.clientHeight < 60; if (stick.current) setBelow(false); }} className="lounge-scroll h-full space-y-3 overflow-y-auto px-4 py-4" role="log" aria-label="رسائل الاستراحة">
          {msgs.length === 0 && me && <p className="py-16 text-center text-sm leading-7 text-neutral-500">الاستراحة هادية الحين.<br />ابدأ بالسلام، أو أرسل تحدي من تبويب الألعاب.</p>}
          {msgs.map((m) => <Row key={m.id} m={m} mine={m.by === me?.id} myId={me?.id} owner={!!me?.owner} open={open === m.id} toggle={toggle} run={run} answer={answer} jump={jump} rival={rival} />)}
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

const Row = memo(function Row({ m, mine, myId, owner, open, toggle, run, answer, jump, rival }: { m: Msg; mine: boolean; myId?: string; answer: (m: Msg) => void; jump: (id: number) => void; rival: (r: Rival) => void; owner: boolean; open: boolean; toggle: (id: number) => void; run: (fn: string, a: Record<string, unknown>) => void }) {
  if (m.kind === 'order' || m.kind === 'prize') return <p className="rounded-xl bg-brand/10 px-4 py-2.5 text-center text-sm font-medium leading-6 text-accent">{m.body}</p>;
  const c = m.match, q = m.re_to, forMe = !!q && q.by === myId && !mine;
  return (
    <div data-m={m.id} className="flex gap-2.5 rounded-2xl">
      <Avatar id={m.avatar} name={m.name} size={34} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-sm">
          <Name name={m.name ?? 'زائر'} xp={m.xp} /><span className="shrink-0 text-[11px] text-neutral-500">مستوى {level(m.xp)}</span><BadgeTag badge={m.badge} />
          <time className="ms-auto shrink-0 text-[11px] text-neutral-400">{time(m.at)}</time>
        </div>
        {c ? (
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-neutral-200 bg-surface px-4 py-3 text-sm">
            <span className="leading-6">{c.status === 'done' ? (c.winner ? <><bdi className="font-bold text-accent">{c.winner}</bdi> فاز في {GAMES[c.game].name}</> : <>تعادل في {GAMES[c.game].name} مع <bdi>{c.p2}</bdi></>)
              : c.status === 'playing' ? <>يلعب {GAMES[c.game].name} مع <bdi className="font-bold">{c.p2}</bdi></> : c.status === 'cancelled' ? <span className="text-neutral-500">تحدي {GAMES[c.game].name} انتهى</span> : c.to ? <>يتحدى <bdi className="font-bold">{c.to_id === myId ? 'أنت' : c.to}</bdi> في <b>{GAMES[c.game].name}</b></> : <>مين يلعب معي <b>{GAMES[c.game].name}</b>؟</>}</span>
            {c.status === 'open' && !mine && (!c.to_id || c.to_id === myId) && <button type="button" onClick={() => run('accept', { p_match: c.id })} className="rounded-full bg-brand px-4 py-2 font-bold text-brand-ink hover:bg-brand-dark">أقبل التحدي</button>}
          </div>
        ) : (
          <div className="mt-1 flex items-end gap-1">
            <div className={`w-fit min-w-0 rounded-2xl border px-3.5 py-2 text-[15px] leading-6 ${mine ? 'border-transparent bg-brand/20' : forMe ? 'border-brand bg-surface' : 'border-neutral-200 bg-surface'}`}>
              {q && <button type="button" onClick={() => jump(q.id)} className="mb-1.5 block w-full rounded-lg border-s-[3px] border-brand bg-neutral-900/5 px-2.5 py-1 text-start text-xs leading-5"><bdi className="font-bold text-accent">{q.by === myId ? 'أنت' : q.name}</bdi><span className="line-clamp-1 break-all text-neutral-600" dir="auto">{q.body ?? 'رسالة محذوفة'}</span></button>}
              <p dir="auto" className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{m.body}</p>
            </div>
            <button type="button" onClick={() => toggle(m.id)} aria-expanded={open} aria-label="تفاعل" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-neutral-400 hover:text-neutral-900"><Icon name="smiley" className="h-5 w-5" /></button>
            <button type="button" onClick={() => answer(m)} aria-label={`رد على ${m.name}`} className="-ms-2 grid h-9 w-9 shrink-0 place-items-center rounded-full text-neutral-400 hover:text-neutral-900"><Icon name="arrow-bend-up-left" className="h-5 w-5 -scale-x-100" /></button>
          </div>
        )}
        {(open || m.re) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {REACTIONS.filter((e) => open || m.re?.[e]).map((e) => (
              <button key={e} type="button" aria-pressed={!!m.my?.includes(e)} aria-label={`تفاعل ${e}`} onClick={() => { run('react', { p_message: m.id, p_emoji: e }); if (open) toggle(m.id); }}
                className={`flex h-9 min-w-10 items-center justify-center gap-1 rounded-full border px-2 text-sm ${m.my?.includes(e) ? 'border-brand bg-brand/15' : 'border-neutral-200 bg-surface hover:border-neutral-400'}`}>{e}{!!m.re?.[e] && <span className="text-xs tabular-nums">{m.re[e]}</span>}</button>
            ))}
            {open && !mine && m.by && <button type="button" onClick={() => rival({ id: m.by!, name: m.name!, avatar: m.avatar })} className="flex h-9 items-center gap-1 rounded-full border border-neutral-300 px-3 text-xs font-bold hover:border-brand"><Icon name="sword" className="h-4 w-4 text-accent" />تحدّاه</button>}
            {open && owner && <OwnerTools m={m} run={run} done={() => toggle(m.id)} />}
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
