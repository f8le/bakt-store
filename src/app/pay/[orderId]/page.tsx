import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { requirePageUser } from '@/lib/auth';
import { UUID_RE } from '@/lib/format';
import { SITE } from '@/lib/site';
import PayForm from '@/components/PayForm';
import OrderSummary from '@/components/OrderSummary';
import Link from 'next/link';
import { applePayEnabled } from '@/lib/payment-methods';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'إتمام الدفع', robots: { index: false } };

export default async function Pay({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  if (!UUID_RE.test(orderId)) notFound();
  const { sb } = await requirePageUser(`/pay/${orderId}`);
  // RLS: لا يرى إلا طلباته. والمبلغ يُقرأ من قاعدة البيانات وليس من الرابط
  const { data: o } = await sb.from('orders').select('id,product_name,quantity,subtotal_halalas,discount_halalas,total_halalas,coupon_code,coupon_id,created_at,payment_status').eq('id', orderId).maybeSingle();
  if (!o) notFound();
  if (o.payment_status !== 'pending') redirect(`/orders/${o.id}`);
  // الكوبون محجوز للطلب 30 دقيقة فقط؛ بعدها قد يستخدمه غيره، فلا ندفع بسعر مخصوم منتهٍ
  const couponExpired = !!o.coupon_id && Date.now() - new Date(o.created_at).getTime() > 30 * 60_000;
  if (couponExpired) return (
    <div className="card mx-auto max-w-md space-y-3 p-6 text-center">
      <h1 className="text-lg font-bold">انتهت مهلة هذا الطلب</h1>
      <p className="text-sm text-neutral-500">الطلبات التي فيها كوبون خصم تبقى محجوزة 30 دقيقة. أنشئ طلبًا جديدًا من السلة.</p>
      <Link href="/cart" className="btn">العودة للسلة</Link>
    </div>
  );

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="card p-4">
        <div className="text-sm text-neutral-500">ملخص الطلب</div>
        <div className="mt-2"><OrderSummary sb={sb} order={o} /></div>
      </div>
      <div className="card p-4">
        <PayForm orderId={o.id} amount={o.total_halalas} description={`${SITE.nameAr} - ${o.product_name}`.slice(0, 200)}
          publishableKey={process.env.MOYASAR_PUBLISHABLE_KEY!} callbackUrl={`${SITE.url}/orders/${o.id}`} applePay={applePayEnabled(process.env.APPLE_PAY_ENABLED)} />
      </div>
      <p className="text-center text-xs text-neutral-500">تتم معالجة الدفع لدى بوابة الدفع مباشرة، ولا تمر بيانات بطاقتك عبر خوادمنا.</p>
    </div>
  );
}
