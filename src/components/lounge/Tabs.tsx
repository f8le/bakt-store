'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Avatar from '@/components/Avatar';
import CopyCode from './CopyCode';
import Icon from '@/components/Icon';
import { ORDER_XP, PRIZES, QUESTS, untilText, xpText } from '@/lib/lounge';
import { BadgeTag, Name, useNow } from './bits';
import type { Lounge } from './useLounge';

export function Quests({ l }: { l: Lounge }) {
  const q = l.quests;
  return (
    <div className="lounge-scroll min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
      <p className="text-sm leading-6 text-neutral-500">تتجدد كل يوم 12 بالليل، ونقاطها تنزل لك تلقائي.</p>
      <ul className="space-y-2.5">
        {QUESTS.map((x) => {
          const n = Math.min(x.goal, q?.[x.key] ?? 0), done = n >= x.goal;
          return (
            <li key={x.key} className="rounded-2xl border border-neutral-200 bg-surface p-4">
              <div className="flex items-center justify-between gap-3"><span className="font-bold">{x.title}</span><span className={`flex shrink-0 items-center gap-1 text-sm font-bold ${done ? 'text-accent' : 'text-neutral-500'}`}>{done && <Icon name="check-circle" className="h-5 w-5" />}{xpText(x.xp, true)}</span></div>
              <div className="mt-3 flex items-center gap-3"><div className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-200"><div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${(n / x.goal) * 100}%` }} /></div><span className="text-xs tabular-nums text-neutral-500" dir="ltr">{n} / {x.goal}</span></div>
            </li>
          );
        })}
      </ul>
      <div className="rounded-2xl bg-brand p-4 text-brand-ink">
        <div className="flex items-center justify-between gap-3 text-lg font-bold"><span>دعم المتجر</span><span>{xpText(ORDER_XP, true)}</span></div>
        <p className="mt-1 text-sm leading-6">على كل طلب يتسلّم لك من بكت، بدون حد.{q?.orders ? ` انحسب لك ${q.orders} طلب.` : ''}</p>
        <Link href={l.me?.registered === false ? '/login' : '/products'} className="mt-3 inline-flex h-11 items-center rounded-xl bg-brand-ink px-5 text-sm font-bold text-accent">{l.me?.registered === false ? 'سجّل دخولك عشان ينحسب' : 'تصفح المنتجات'}</Link>
      </div>
    </div>
  );
}

export function Leaderboard({ l }: { l: Lounge }) {
  const now = useNow(1000), path = usePathname(), b = l.board;
  return (
    <div className="lounge-scroll min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
      <section className="rounded-2xl border border-brand/40 bg-brand/10 p-4">
        <h3 className="font-bold">جوائز الأسبوع</h3>
        <ol className="mt-3 grid grid-cols-3 gap-2 text-center">{PRIZES.map((p, i) => <li key={i} className={`rounded-xl px-1 py-3 ${i === 0 ? 'bg-brand text-brand-ink' : 'bg-surface'}`}><b className="block text-2xl leading-tight">{p}%</b><span className="text-xs">{['المركز الأول', 'المركز الثاني', 'المركز الثالث'][i]}</span></li>)}</ol>
        <p className="mt-3 text-sm leading-6 text-neutral-600">كود خصم على أي اشتراك في بكت. يتصفّر بعد <b className="tabular-nums text-accent">{b ? untilText((b.until - now) / 1000) : '…'}</b></p>
      </section>
      {b?.prize && <section className="space-y-2 rounded-2xl bg-brand p-4 text-brand-ink"><h3 className="text-lg font-bold">مبروك المركز {['الأول', 'الثاني', 'الثالث'][b.prize.rank - 1]}</h3><p className="text-sm leading-6">خصم {b.prize.percent}% لحسابك أنت فقط، مرة وحدة، وينتهي {new Date(b.prize.expires).toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' })}.</p><CopyCode code={b.prize.code} /></section>}
      {l.me && !l.me.registered && <p className="rounded-xl border border-neutral-200 bg-surface px-4 py-3 text-sm leading-7">الصدارة والجوائز للمسجلين. <Link href={`/login?next=${encodeURIComponent(path)}`} className="font-bold text-accent underline underline-offset-4">سجّل دخولك</Link>، ونقاطك بعدها تنحسب على حسابك.</p>}
      {l.me?.team && <p className="text-sm leading-6 text-neutral-500">فريق المتجر يلعب، بس ما يدخل في الصدارة ولا الجوائز.</p>}
      {b && b.rows.length === 0 && <p className="py-8 text-center text-sm leading-7 text-neutral-500">الأسبوع توّه بادي والمراكز فاضية.</p>}
      <ol className="space-y-1.5">
        {b?.rows.map((r) => (
          <li key={r.rank} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${r.me ? 'bg-brand/20' : 'bg-neutral-50'}`}>
            <b className={`w-5 text-center tabular-nums ${r.rank <= 3 ? 'text-accent' : 'text-neutral-500'}`}>{r.rank}</b><Avatar id={r.avatar} name={r.name} size={34} />
            <span className="flex min-w-0 flex-1 items-center gap-1.5 text-sm"><Name name={r.name} xp={r.total} /><BadgeTag badge={r.badge} /></span><b className="shrink-0 text-sm tabular-nums">{xpText(r.xp)}</b>
          </li>
        ))}
      </ol>
      {b && !b.rows.some((r) => r.me) && <p className="text-center text-sm text-neutral-500">نقاطك هالأسبوع: <b className="text-neutral-900">{b.mine}</b></p>}
    </div>
  );
}
