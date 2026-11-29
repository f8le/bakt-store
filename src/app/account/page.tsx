import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { requirePageUser } from '@/lib/auth';
import { FULFIL_LABELS, PAY_LABELS, formatSAR } from '@/lib/format';
import type { userClient } from '@/lib/supabase/server';
import AccountSettings from '@/components/AccountSettings';
import Reveal from '@/components/motion/Reveal';
import EmptyState from '@/components/ui/EmptyState';
import { CardListSkeleton, Skeleton, SkeletonRegion } from '@/components/ui/Skeletons';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'حسابي', robots: { index: false } };
type SB = Awaited<ReturnType<typeof userClient>>;

async function Orders({ sb }: { sb: SB }) {
  const { data: orders } = await sb.from('orders').select('id,product_name,quantity,total_halalas,payment_status,fulfillment_status,created_at').order('created_at', { ascending: false }).limit(50);
  if (!orders?.length) return <EmptyState title="لا توجد طلبات بعد" text="ستظهر هنا طلباتك وحالتها." href="/products" action="تصفّح المنتجات" />;
  return (
    <div className="space-y-2">
      {orders.map((o, n) => (
        <Reveal key={o.id} index={n}>
          <Link href={`/orders/${o.id}`} className="card card-lift flex flex-wrap items-center justify-between gap-2 p-4">
            <div><div className="font-semibold">{o.product_name} × {o.quantity}</div>
              <div className="text-xs text-ink-2">{new Date(o.created_at).toLocaleDateString('ar-SA-u-nu-latn')}</div></div>
            <div className="text-sm"><span className="font-bold">{formatSAR(o.total_halalas)}</span>
              <span className="ms-3 text-ink-2">{PAY_LABELS[o.payment_status]} • {FULFIL_LABELS[o.fulfillment_status]}</span></div>
          </Link>
        </Reveal>
      ))}
    </div>
  );
}

async function Settings({ sb, userId }: { sb: SB; userId: string }) {
  const { data: profile } = await sb.from('profiles').select('full_name,phone').eq('id', userId).maybeSingle();
  return <AccountSettings userId={userId} fullName={profile?.full_name ?? ''} phone={profile?.phone ?? ''} />;
}

export default async function Account() {
  const { user, sb } = await requirePageUser('/account');   // الحماية قبل أي بيانات (التحويل لتسجيل الدخول يبقى HTTP 307)
  return (
    <div className="space-y-6">
      <div className="anim-rise flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">حسابي</h1><p className="text-sm text-ink-2" dir="ltr">{user.email}</p></div>
        <Link href="/account/products" className="btn">منتجاتي</Link>
      </div>
      <section className="space-y-3"><h2 className="text-lg font-bold">طلباتي</h2>
        <Suspense fallback={<SkeletonRegion label="جارٍ تحميل طلباتك…"><CardListSkeleton /></SkeletonRegion>}><Orders sb={sb} /></Suspense></section>
      <Suspense fallback={<Skeleton className="h-48" />}><Settings sb={sb} userId={user.id} /></Suspense>
    </div>
  );
}
