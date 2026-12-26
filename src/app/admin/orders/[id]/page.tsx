import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FULFIL_LABELS, PAY_LABELS, UUID_RE, formatSAR } from '@/lib/format';
import { getOrderAdmin, requireAdminPage } from '@/lib/admin-data';
import { admin } from '@/lib/supabase/admin';
import OrderSummary from '@/components/OrderSummary';
import OrderActions from '@/components/OrderActions';

export const dynamic = 'force-dynamic';
export default async function AdminOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireAdminPage(`/admin/orders/${id}`, 'orders');
  if (!UUID_RE.test(id)) notFound();
  const d = await getOrderAdmin(id);
  if (!d) notFound();
  const { order: o } = d;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-bold">طلب <span dir="ltr" className="text-lg">{o.id.slice(0, 8)}</span></h1><Link href="/admin/orders" className="text-sm text-accent">كل الطلبات</Link></div>
      <section className="card grid gap-2 p-4 text-sm sm:grid-cols-2">
        <div>العميل: <span dir="ltr">{d.email}</span></div><div>المنتجات: {o.product_name}</div>
        <div>المبلغ: <b>{formatSAR(o.total_halalas)}</b>{o.discount_halalas > 0 && <span className="text-green-700"> (خصم {formatSAR(o.discount_halalas)} بكوبون <span dir="ltr">{o.coupon_code}</span>)</span>}</div><div>التاريخ: {new Date(o.created_at).toLocaleString('ar-SA-u-nu-latn')}</div>
        <div>الدفع: <b>{PAY_LABELS[o.payment_status]}</b></div><div>التسليم: <b>{FULFIL_LABELS[o.fulfillment_status]}</b></div>
        <div className="sm:col-span-2" dir="ltr">ID: {o.id}</div>
        {o.payment_reference && <div className="sm:col-span-2" dir="ltr">Payment ref: {o.payment_reference}</div>}
      </section>
      {/* عناصر الطلب: تُقرأ بعد requireAdminPage أعلاه */}
      <section className="card p-4"><h2 className="mb-2 text-sm font-bold">العناصر</h2><OrderSummary sb={admin()} order={o} /></section>
      <OrderActions id={o.id} pay={o.payment_status} ful={o.fulfillment_status} total={formatSAR(o.total_halalas)} canRefund={me.owner} />
      {o.refunded_at && <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">استُرد المبلغ في {new Date(o.refunded_at).toLocaleString('ar-SA-u-nu-latn')}.</p>}
      <section className="card p-4 text-sm"><h2 className="mb-2 font-bold">المدفوعات ({d.payments.length})</h2>
        {d.payments.map((p) => <div key={p.provider_payment_id} className="flex justify-between border-t py-2" dir="ltr"><span>{p.provider}: {p.provider_payment_id}</span><span>{formatSAR(p.amount_halalas)} • {p.status}</span></div>)}
        {d.payments.length === 0 && <p className="text-neutral-500">لا مدفوعات.</p>}</section>
      <section className="card p-4 text-sm"><h2 className="mb-2 font-bold">التسليم ({d.deliveries.length})</h2>
        {d.deliveries.map((x) => <div key={x.inventory_item_id} className="border-t py-2" dir="ltr">item {x.inventory_item_id.slice(0, 8)} • {new Date(x.delivered_at).toLocaleString('en-GB')}</div>)}
        {d.deliveries.length === 0 && <p className="text-neutral-500">لا تسليم.</p>}</section>
      <section className="card p-4 text-sm"><h2 className="mb-2 font-bold">السجل</h2>
        {d.logs.map((l, i) => <div key={i} className="flex justify-between border-t py-2" dir="ltr"><span>{l.action}</span><span className="text-neutral-400">{new Date(l.created_at).toLocaleString('en-GB')}</span></div>)}
        {d.logs.length === 0 && <p className="text-neutral-500">لا أحداث.</p>}</section>
    </div>
  );
}
