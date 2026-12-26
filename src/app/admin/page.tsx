import Icon from '@/components/Icon';
import Link from 'next/link';
import { FULFIL_LABELS, PAY_LABELS, formatSAR } from '@/lib/format';
import { getMyStaffStats, getRecentOrders, getSalesDaily, getStats, getWaitingByProduct, logAdminAccess, requirePanelPage } from '@/lib/admin-data';
import SalesChart from '@/components/SalesChart';
import StaffHome from '@/components/staff/StaffHome';
import CountUp from '@/components/CountUp';
import RangeLabel from '@/components/RangeLabel';

export const dynamic = 'force-dynamic';

/** نسبة التغيّر مقابل الفترة السابقة */
function Delta({ cur, prev }: { cur: number; prev: number }) {
  if (prev === 0) return cur > 0 ? <span className="text-xs text-green-700">جديد</span> : <span className="text-xs text-neutral-400">—</span>;
  const pct = Math.round(((cur - prev) / prev) * 100);
  const up = pct >= 0;
  return <span className={`inline-flex items-center gap-1 text-xs font-semibold ${up ? 'text-green-700' : 'text-red-600'}`}><Icon name={up ? 'trend-up' : 'trend-down'} className="h-3.5 w-3.5" /> {Math.abs(pct)}%<span className="font-normal text-neutral-400"> عن الفترة السابقة</span></span>;
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const me = await requirePanelPage('/admin');
  if (!me.owner) {
    const [mine] = await Promise.all([getMyStaffStats(30), logAdminAccess(me.id)]);
    return <StaffHome s={mine} perms={me.perms} />;
  }
  const range = (await searchParams).range === '7' ? 7 : 30;
  const [s, daily, recent, waitingMap] = await Promise.all([getStats(), getSalesDaily(range), getRecentOrders(), getWaitingByProduct(), logAdminAccess(me.id)]);
  const waitingOrders = [...waitingMap.values()].reduce((t, w) => t + w.orders, 0);
  // الدالة تعيد الفترة السابقة + الحالية متتاليتين
  const prev = daily.slice(0, daily.length - range), cur = daily.slice(-range);
  const sum = (a: typeof daily, k: 'revenue' | 'orders') => a.reduce((t, d) => t + d[k], 0);
  const rev = sum(cur, 'revenue'), revP = sum(prev, 'revenue'), ord = sum(cur, 'orders'), ordP = sum(prev, 'orders');
  const aov = ord ? Math.round(rev / ord) : 0, aovP = ordP ? Math.round(revP / ordP) : 0;

  const kpis: [string, boolean, number, number][] = [
    [`المبيعات (${range} يومًا)`, true, rev, revP],
    [`الطلبات المدفوعة (${range} يومًا)`, false, ord, ordP],
    ['متوسط قيمة الطلب', true, aov, aovP],
  ];
  const totals: [string, string | number, string?][] = [
    ['إجمالي المبيعات', formatSAR(s.sales_halalas)], ['كل الطلبات', s.orders_total, '/admin/orders'],
    ['بانتظار الدفع', s.orders_pending, '/admin/orders?pay=pending'], ['العملاء', s.customers, '/admin/customers'],
  ];

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">لوحة التحكم</h1>
      {waitingOrders > 0 && (
        <Link href="/admin/orders?pay=paid&ful=pending" className="block rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
          ⏳ {waitingOrders} طلب مدفوع ينتظر التسليم. أضف الأكواد لمخزون منتجاتها وستُسلَّم تلقائيًا.
        </Link>
      )}
      {s.fulfillment_failed > 0 && (
        <Link href="/admin/orders?pay=paid&ful=failed" className="block rounded-xl border border-red-300 bg-red-50 p-4 text-red-800">
          <Icon name="warning" className="me-1 inline h-5 w-5 align-text-bottom" /> {s.fulfillment_failed} طلب مدفوع تعذّر تسليمه (نفاد مخزون غالبًا). أضف مخزونًا ثم تواصل مع العميل أو أعد له المبلغ.
        </Link>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {kpis.map(([t, money, c, p], i) => (
          <div key={i} className="card space-y-1 p-4">
            <div className="text-sm text-neutral-500">{t}</div>
            <div className="text-2xl font-bold tabular-nums"><CountUp value={c} money={money} /></div>
            <Delta cur={c} prev={p} />
          </div>
        ))}
      </div>

      <section className="card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">المبيعات اليومية</h2>
          <div className="flex rounded-lg border border-neutral-200 p-0.5 text-sm" role="group" aria-label="الفترة">
            {[7, 30].map((r) => (
              <Link key={r} href={`/admin?range=${r}`} aria-current={range === r ? 'true' : undefined}
                className={`rounded-md px-3 py-1 ${range === r ? 'bg-brand font-semibold text-brand-ink' : 'text-neutral-500 hover:text-neutral-900'}`}><RangeLabel>{r} يومًا</RangeLabel></Link>
            ))}
          </div>
        </div>
        {rev === 0 ? <p className="py-16 text-center text-sm text-neutral-500">لا مبيعات في آخر {range} يومًا.</p> : <SalesChart key={range} data={cur} />}
      </section>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {totals.map(([t, v, href]) => {
          const body = <><div className="text-xs text-neutral-500">{t}</div><div className="mt-1 text-lg font-bold tabular-nums">{v}</div></>;
          return href ? <Link key={t} href={href} className="card p-3 transition hover:border-brand/60">{body}</Link> : <div key={t} className="card p-3">{body}</div>;
        })}
      </div>

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between p-4 pb-2"><h2 className="font-bold">آخر الطلبات</h2><Link href="/admin/orders" className="inline-flex items-center gap-1 text-sm text-accent hover:underline">كل الطلبات <Icon name="arrow-left" className="h-4 w-4" /></Link></div>
        {recent.length === 0 ? <p className="p-6 text-center text-sm text-neutral-500">لا طلبات بعد.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <tbody className="divide-y">
                {recent.map((o) => (
                  <tr key={o.id} className="hover:bg-neutral-50">
                    <td className="p-3"><Link href={`/admin/orders/${o.id}`} className="font-semibold hover:text-accent">{o.product_name}</Link>
                      <div className="text-xs text-neutral-500" dir="ltr" style={{ textAlign: 'right' }}>{o.email}</div></td>
                    <td className="whitespace-nowrap p-3 font-bold tabular-nums">{formatSAR(o.total_halalas)}</td>
                    <td className="whitespace-nowrap p-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${o.payment_status === 'paid' ? (o.fulfillment_status === 'failed' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700') : 'bg-neutral-100 text-neutral-600'}`}>
                        {o.payment_status === 'paid' && o.fulfillment_status === 'failed' ? 'فشل التسليم' : o.payment_status === 'paid' ? FULFIL_LABELS[o.fulfillment_status] : PAY_LABELS[o.payment_status]}
                      </span>
                    </td>
                    <td className="whitespace-nowrap p-3 text-xs text-neutral-500">{new Date(o.created_at).toLocaleString('ar-SA-u-nu-latn', { dateStyle: 'short', timeStyle: 'short' })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card p-4"><h2 className="mb-2 font-bold">الأكثر مبيعًا</h2>
          {s.top_products.length === 0 ? <p className="text-sm text-neutral-500">لا مبيعات بعد.</p> : (
            <ul className="divide-y text-sm">{s.top_products.map((p) => <li key={p.product_name} className="flex justify-between py-2"><span>{p.product_name}</span><span className="tabular-nums">{p.qty} • {formatSAR(p.revenue)}</span></li>)}</ul>)}
        </section>
        <section className="card p-4"><h2 className="mb-2 font-bold">مخزون منخفض (≤ 5)</h2>
          {s.low_stock.length === 0 ? <p className="text-sm text-neutral-500">لا شيء.</p> : (
            <ul className="divide-y text-sm">{s.low_stock.map((p) => <li key={p.id} className="flex justify-between py-2"><Link className="text-accent" href={`/admin/inventory/${p.id}`}>{p.name}</Link><span className={p.available === 0 ? 'font-bold text-red-600' : ''}>{p.available}</span></li>)}</ul>)}
        </section>
      </div>
    </div>
  );
}
