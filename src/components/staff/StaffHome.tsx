import Link from 'next/link';
import { SITE } from '@/lib/site';
import { formatSAR } from '@/lib/format';
import { duration, type Perm, type StaffRow } from '@/lib/staff';
import Avatar from '../Avatar';
import Icon from '../Icon';
import { ADMIN_NAV } from '@/lib/admin-nav';
import CopyLink from './CopyLink';

/** رئيسية الموظف: أرقامه هو ورابطه والأقسام المفتوحة له. بلا مبيعات المتجر */
export default function StaffHome({ s, perms }: { s: StaffRow | null; perms: Perm[] }) {
  const links = ADMIN_NAV.filter((n) => n.perm && perms.includes(n.perm));
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Avatar id={s?.avatar} name={s?.full_name || s?.email} size={56} />
        <div><h1 className="text-2xl font-bold">أهلًا {s?.full_name?.split(' ')[0] || 'فيك'}</h1><Link href="/account" className="text-sm text-accent">تغيير الاسم أو الصورة</Link></div>
      </div>
      {s && <>
        <section className="card p-4"><h2 className="mb-3 text-sm font-bold text-neutral-500">آخر 30 يوم</h2>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {([['وقتك اليوم', duration(s.seconds_today)], ['عملياتك', s.actions], ['طلبات جبتها', s.orders], ['مبيعاتك', formatSAR(s.revenue)]] as const).map(([t, v]) => <div key={t}><dt className="text-xs text-neutral-500">{t}</dt><dd className="mt-1 text-lg font-bold tabular-nums">{v}</dd></div>)}
          </dl></section>
        <section className="card space-y-3 p-4"><h2 className="font-bold">رابطك</h2>
          <p className="text-sm text-neutral-500">انشره للزباين. اللي يدخل منه ويشتري خلال 30 يوم يُحسب طلبه لك.</p>
          <CopyLink url={`${SITE.url}/?ref=${s.ref_code}`} />
          {s.coupon_code && <p className="text-sm">كوبونك: <b dir="ltr" className="font-mono">{s.coupon_code}</b></p>}</section>
      </>}
      {links.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{links.map((n) => <Link key={n.href} href={n.href} className="card flex items-center gap-3 p-4 font-semibold transition hover:border-brand/60"><Icon name={n.icon} />{n.label}</Link>)}</div>
      ) : <p className="card p-6 text-center text-sm text-neutral-500">ما انفتحت لك أقسام بعد. كلّم صاحب المتجر.</p>}
      <p className="text-xs text-neutral-500">وقتك في الموقع وعملياتك في الإدارة وطلباتك تظهر لصاحب المتجر.</p>
    </div>
  );
}
