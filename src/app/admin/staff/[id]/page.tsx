import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getStaffMember, requireAdminPage } from '@/lib/admin-data';
import { UUID_RE, formatSAR } from '@/lib/format';
import { SITE } from '@/lib/site';
import { describeLog, duration } from '@/lib/staff';
import Icon from '@/components/Icon';
import { HoursChart, StaffAvatar, WorkBadge, seenText } from '@/components/staff/StaffBits';
import StaffEditor from '@/components/staff/StaffEditor';
import { RangeTabs, rangeOf } from '@/components/staff/RangeTabs';

export const dynamic = 'force-dynamic';
const dt = (s: string) => new Date(s).toLocaleString('ar-SA-u-nu-latn', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Riyadh' });

export default async function StaffMember({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ days?: string }> }) {
  const { id } = await params;
  await requireAdminPage(`/admin/staff/${id}`);
  if (!UUID_RE.test(id)) notFound();
  const days = rangeOf((await searchParams).days);
  const d = await getStaffMember(id, days);
  if (!d) notFound();
  const { staff: s } = d, now = Date.now();
  const stats: [string, string | number][] = [['وقته في الموقع', duration(s.seconds)], ['عملياته', s.actions], ['طلبات جابها', s.orders], ['زباين', s.customers], ['مبيعاته', formatSAR(s.revenue)], ['وقته اليوم', duration(s.seconds_today)]];
  return (
    <div className="space-y-4">
      <Link href={`/admin/staff?days=${days}`} className="inline-flex items-center gap-1 text-sm text-accent"><Icon name="arrow-right" className="h-4 w-4" />كل الموظفين</Link>
      <section className="card space-y-4 p-4">
        <div className="flex items-center gap-3">
          <StaffAvatar s={s} now={now} size={64} />
          <div className="min-w-0 flex-1"><h1 className="truncate pb-1.5 text-xl font-bold leading-normal">{s.full_name || 'بدون اسم'}</h1>
            <p dir="ltr" className="truncate text-end text-sm text-neutral-500">{s.email}</p><p className="text-sm text-neutral-500">{seenText(s, now)}</p></div>
          <WorkBadge s={s} />
        </div>
        <RangeTabs base={`/admin/staff/${id}`} days={days} />
        <dl className="grid grid-cols-3 gap-x-2 gap-y-4 text-center">
          {stats.map(([t, v]) => <div key={t} className="flex flex-col-reverse"><dt className="text-xs text-neutral-500">{t}</dt><dd className="font-bold tabular-nums">{v}</dd></div>)}
        </dl>
      </section>
      {days > 1 && <section className="card p-4"><h2 className="mb-3 font-bold">وقته كل يوم</h2><HoursChart days={d.days} /></section>}
      <section className="card p-4"><h2 className="mb-2 font-bold">وش سوى</h2>
        {d.logs.length === 0 ? <p className="text-sm text-neutral-500">ما سوى شي في الإدارة بعد.</p> : (
          <ul className="max-h-96 divide-y overflow-y-auto text-sm">{d.logs.map((l) => (
            <li key={l.id} className="flex items-start justify-between gap-3 py-2.5"><span className="min-w-0">{describeLog(l)}{l.name && <span className="block truncate text-xs text-neutral-500">{l.name}</span>}</span>
              <time dateTime={l.created_at} className="shrink-0 text-xs text-neutral-500">{dt(l.created_at)}</time></li>))}</ul>)}
      </section>
      <section className="card p-4"><h2 className="mb-2 font-bold">آخر الطلبات اللي جابها</h2>
        {d.referrals.length === 0 ? <p className="text-sm text-neutral-500">ما جاب طلبات مدفوعة بعد.</p> : (
          <ul className="divide-y text-sm">{d.referrals.map(({ source, orders: o }) => (
            <li key={o.id} className="flex items-center justify-between gap-3 py-2.5"><span className="min-w-0"><Link href={`/admin/orders/${o.id}`} className="block truncate hover:text-accent">{o.product_name}</Link>
              <span className="text-xs text-neutral-500">{source === 'coupon' ? 'بكوبونه' : 'من رابطه'} · {dt(o.created_at)}</span></span><b className="shrink-0 tabular-nums">{formatSAR(o.total_halalas)}</b></li>))}</ul>)}
      </section>
      <StaffEditor key={s.user_id} id={s.user_id} permissions={s.permissions} active={s.is_active} refCode={s.ref_code} couponId={s.coupon_id} coupons={d.coupons} site={SITE.url} />
    </div>
  );
}
