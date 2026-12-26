import type { Metadata } from 'next';
import Link from 'next/link';
import { currentAccess, requirePageUser } from '@/lib/auth';
import { FULFIL_LABELS, PAY_LABELS, formatSAR, isUnpaid } from '@/lib/format';
import { listMyOrders } from '@/lib/my-orders';
import AvatarPicker from '@/components/AvatarPicker';
import AccountSettings from '@/components/AccountSettings';
import DeleteOrders from '@/components/DeleteOrders';
import Icon from '@/components/Icon';
import { getSettings } from '@/lib/settings';
import { SITE } from '@/lib/site';
import EmptyState from '@/components/EmptyState';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'حسابي', robots: { index: false } };

export default async function Account() {
  const { user, sb } = await requirePageUser('/account');
  const [{ data: profile }, orders, access, { whatsapp }] = await Promise.all([
    sb.from('profiles').select('full_name,phone,avatar,created_at').eq('id', user.id).maybeSingle(),
    listMyOrders(sb, user.id),
    currentAccess(),
    getSettings(),
  ]);
  const unpaid = orders.filter((o) => isUnpaid(o.payment_status)).length;
  const paid = orders.filter((o) => o.payment_status === 'paid');
  const stats: [string, string | number][] = [
    ['عضو من', new Date(profile?.created_at ?? user.created_at).toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { month: 'numeric', year: 'numeric' })],
    ['طلباتك', paid.length], ['منتجاتك', paid.reduce((t, o) => t + o.quantity, 0)],
  ];
  return (
    <div className="space-y-6">
      <section className="card space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-4">
          <AvatarPicker userId={user.id} avatar={profile?.avatar ?? null} name={profile?.full_name || user.email || ''} />
          <div className="min-w-0 flex-1"><h1 className="truncate pb-1.5 text-2xl font-bold leading-normal">{profile?.full_name || 'حسابي'}</h1><p className="truncate text-end text-sm text-neutral-500" dir="ltr">{user.email}</p></div>
        </div>
        <dl className="grid grid-cols-3 gap-2 rounded-xl bg-neutral-50 p-3 text-center">
          {stats.map(([t, v]) => <div key={t} className="flex flex-col-reverse"><dt className="text-xs text-neutral-500">{t}</dt><dd className="font-bold tabular-nums">{v}</dd></div>)}
        </dl>
        <div className="flex flex-wrap gap-2">
          {access && <Link href="/admin" className="btn-ghost border-accent py-3 text-accent">لوحة الإدارة</Link>}
          <Link href="/account/products" className="btn">منتجاتي</Link>
          <a href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`مرحبًا ${SITE.nameAr}، عندي استفسار`)}`} target="_blank" rel="noopener noreferrer" className="btn-ghost py-3"><Icon name="whatsapp-logo" />تواصل واتساب</a>
          <form action="/api/auth/signout" method="post"><button className="btn-ghost py-3">تسجيل الخروج</button></form>
        </div>
      </section>
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">طلباتي</h2>
          {unpaid > 1 && <DeleteOrders />}
        </div>
        {!orders.length ? <EmptyState image="/illustrations/empty-orders.webp" width={143} height={168} title="لا توجد طلبات بعد">أول طلب لك سيظهر هنا.</EmptyState> : (
          <div className="space-y-2">
            {orders.map((o) => (
              <div key={o.id} className="card p-4 hover:shadow-md">
                <Link href={`/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-2">
                  <div><div className="font-semibold">{o.product_name}{o.quantity > 1 && <span className="text-neutral-500"> · {o.quantity} قطع</span>}</div>
                    <div className="text-xs text-neutral-500">{new Date(o.created_at).toLocaleDateString('ar-SA-u-nu-latn')}</div></div>
                  <div className="text-sm"><span className="font-bold">{formatSAR(o.total_halalas)}</span>
                    <span className="ms-3 text-neutral-500">{PAY_LABELS[o.payment_status]} • {FULFIL_LABELS[o.fulfillment_status]}</span></div>
                </Link>
                {isUnpaid(o.payment_status) && <div className="mt-3 border-t border-neutral-200 pt-3"><DeleteOrders orderId={o.id} /></div>}
              </div>
            ))}
          </div>
        )}
      </section>
      <AccountSettings userId={user.id} fullName={profile?.full_name ?? ''} phone={profile?.phone ?? ''} />
    </div>
  );
}
