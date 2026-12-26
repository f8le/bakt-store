import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FULFIL_LABELS, PAY_LABELS, UUID_RE, formatSAR } from '@/lib/format';
import { getCustomerAdmin, requireAdminPage } from '@/lib/admin-data';
import { can } from '@/lib/auth';
import Avatar from '@/components/Avatar';
import CustomerActions from '@/components/CustomerActions';

export const dynamic = 'force-dynamic';
const dt = (s: string | null) => (s ? new Date(s).toLocaleString('ar-SA-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireAdminPage(`/admin/customers/${id}`, 'customers');
  if (!UUID_RE.test(id)) notFound();
  const d = await getCustomerAdmin(id);
  if (!d) notFound();
  const { customer: c, orders, avatar, isStaff } = d;
  const seesOrders = can(me, 'orders');
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <Avatar id={avatar} name={c.full_name || c.email} size={56} />
          <div><h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold">{c.full_name || 'عميل'}
            {c.role === 'admin' && <span className="rounded-full bg-brand/15 px-2 py-0.5 text-xs text-accent">مشرف</span>}
            {isStaff && <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs">موظف</span>}
            {c.is_banned && <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-700">محظور</span>}</h1>
          <p className="text-sm text-neutral-500" dir="ltr" style={{ textAlign: 'right' }}>{c.email}</p></div>
        </div>
        <Link href="/admin/customers" className="text-sm text-accent">كل العملاء</Link>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {([['الطلبات المدفوعة', Number(c.orders_paid)], ['إجمالي الإنفاق', formatSAR(Number(c.total_spent))], ['التقييمات', Number(c.reviews)], ['آخر دخول', dt(c.last_sign_in_at)]] as [string, string | number][])
          .map(([t, v]) => <div key={t} className="card p-3"><div className="text-xs text-neutral-500">{t}</div><div className="mt-1 font-bold tabular-nums">{v}</div></div>)}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="card overflow-hidden">
          <h2 className="p-4 pb-2 font-bold">الطلبات ({orders.length})</h2>
          {orders.length === 0 ? <p className="p-6 text-center text-sm text-neutral-500">لا طلبات.</p> : (
            <div className="overflow-x-auto"><table className="w-full text-sm"><tbody className="divide-y">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-neutral-50">
                  <td className="p-3">{seesOrders ? <Link href={`/admin/orders/${o.id}`} className="hover:text-accent">{o.product_name}</Link> : o.product_name}<div className="text-xs text-neutral-500">{dt(o.created_at)}</div></td>
                  <td className="whitespace-nowrap p-3 font-bold tabular-nums">{formatSAR(o.total_halalas)}</td>
                  <td className="whitespace-nowrap p-3 text-xs text-neutral-500">{PAY_LABELS[o.payment_status]}{o.payment_status === 'paid' && ` • ${FULFIL_LABELS[o.fulfillment_status]}`}</td>
                </tr>
              ))}
            </tbody></table></div>
          )}
        </section>
        <div className="space-y-4">
          <section className="card space-y-1 p-4 text-sm">
            <h2 className="mb-2 font-bold">البيانات</h2>
            <div className="flex justify-between gap-2"><span className="text-neutral-500">الجوال</span><span dir="ltr">{c.phone || '—'}</span></div>
            <div className="flex justify-between gap-2"><span className="text-neutral-500">التسجيل</span><span>{dt(c.created_at)}</span></div>
            {c.is_banned && <>
              <div className="flex justify-between gap-2"><span className="text-neutral-500">حُظر في</span><span>{dt(c.banned_at)}</span></div>
              {c.ban_reason && <div className="pt-1 text-red-700">السبب: {c.ban_reason}</div>}
            </>}
          </section>
          {(me.owner || (!isStaff && c.role !== 'admin')) && <CustomerActions id={c.id} role={c.role} banned={c.is_banned} self={c.id === me.id} owner={me.owner} />}
          {me.owner && isStaff && <Link href={`/admin/staff/${c.id}`} className="btn-ghost w-full">صفحة الموظف</Link>}
        </div>
      </div>
    </div>
  );
}
