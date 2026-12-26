'use client';
import { useCallback, useEffect, useState } from 'react';
import Avatar from '@/components/Avatar';
import Icon from '@/components/Icon';
import { DUELS, GAMES, level, type Duel, type Person } from '@/lib/lounge';
import { BadgeTag, GameIcon, Name } from './bits';
import type { Lounge } from './useLounge';

export type Rival = Pick<Person, 'id' | 'name' | 'avatar'>;

/** المتصلون الآن ← اختر شخصًا ← اختر اللعبة */
export default function People({ l, who, pick, duel }: { l: Lounge; who: Rival | 'list'; pick: (w: Rival | 'list' | null) => void; duel: (g: Duel, to: string) => Promise<string | null> }) {
  const [list, setList] = useState<Person[] | null>(null);
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const { rpc } = l, live = l.match?.status === 'open' || l.match?.status === 'playing';
  const load = useCallback(() => rpc<Person[]>('people', {}).then(setList, () => setList((o) => o ?? [])), [rpc]);
  useEffect(() => { if (who !== 'list') return; void load(); const t = setInterval(load, 6000); return () => clearInterval(t); }, [who, load]);
  return (
    <div className="lounge-scroll min-h-0 flex-1 overflow-y-auto p-4">
      <button type="button" onClick={() => { setErr(null); pick(null); }} className="mb-2 flex h-10 items-center gap-1 text-sm text-neutral-600 hover:text-neutral-900"><Icon name="arrow-right" className="h-4 w-4" />رجوع</button>
      {err && <p role="alert" className="mb-3 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700">{err}</p>}
      {who === 'list' ? <>
        <h3 className="pb-3 text-lg font-bold">المتصلون الآن</h3>
        {!list ? <p className="py-10 text-center text-sm text-neutral-500">لحظة…</p> : !list.length ? <p className="py-10 text-center text-sm leading-7 text-neutral-500">ما فيه غيرك الحين.<br />أرسل تحدي للشات من تبويب الألعاب، ويوصل لأول واحد يدخل.</p>
          : <ul className="space-y-2">{list.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-surface p-3">
              <Avatar id={p.avatar} name={p.name} size={38} />
              <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 text-sm"><Name name={p.name} xp={p.xp} /><BadgeTag badge={p.badge} /></span><span className="text-xs text-neutral-500">{p.busy ? 'يلعب الحين' : `مستوى ${level(p.xp)}`}</span></span>
              <button type="button" disabled={p.busy || live} onClick={() => { setErr(null); pick(p); }} className="h-10 shrink-0 rounded-full bg-brand px-5 text-sm font-bold text-brand-ink hover:bg-brand-dark disabled:opacity-40">تحدّاه</button>
            </li>))}</ul>}
        {live && <p className="pt-3 text-center text-sm text-neutral-500">عندك تحدي شغال. ألغه أو كمّله أول.</p>}
      </> : <>
        <div className="flex items-center gap-3 pb-4"><Avatar id={who.avatar} name={who.name} size={42} /><h3 className="min-w-0 text-lg font-bold leading-8">وش تلعب مع <bdi>{who.name}</bdi>؟</h3></div>
        <div className="grid grid-cols-2 gap-2.5">{DUELS.map((g) => (
          <button key={g} type="button" disabled={busy || live} onClick={async () => { setBusy(true); setErr(await duel(g, who.id)); setBusy(false); }} className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-surface p-3 text-center text-sm font-bold transition hover:border-brand disabled:opacity-50"><span className="text-accent"><GameIcon g={g} /></span>{GAMES[g].name}</button>
        ))}</div>
        {live && <p className="pt-3 text-center text-sm text-neutral-500">عندك تحدي شغال. ألغه أو كمّله أول.</p>}
      </>}
    </div>
  );
}
