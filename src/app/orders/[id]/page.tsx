import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requirePageUser } from '@/lib/auth';
import { FULFIL_LABELS, PAY_LABELS, UUID_RE, formatSAR } from '@/lib/format';
import { SITE } from '@/lib/site';
import AutoRefresh from '@/components/AutoRefresh';
import Stepper from '@/components/ui/Stepper';
import StatusIcon from '@/components/ui/StatusIcon';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'تفاصيل الطلب', robots: { index: false } };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const { sb } = await requirePageUser(`/orders/${id}`);
  const { data: o } = await sb.from('orders').select('id,product_name,quantity,total_halalas,payment_status,fulfillment_status,created_at').eq('id', id).maybeSingle();
  if (!o) notFound();
  // الحالة الموثوقة تأتي من قاعدة البيانات فقط (يحدّثها الـ Webhook). لا شيء هنا يعتمد على الرابط أو على الحركة

  const paid = o.payment_status === 'paid';
  const waiting = o.payment_status === 'pending' || (paid && o.fulfillment_status === 'pending');
  const step = o.payment_status === 'pending' ? 2 : paid && o.fulfillment_status === 'fulfilled' ? 4 : 3;
  const view =
    o.payment_status === 'pending' ? { kind: 'pending' as const, title: 'بانتظار تأكيد الدفع', text: 'نتحقق من الدفع مع البنك. ستتحدّث الصفحة تلقائيًا.' }
    : paid && o.fulfillment_status === 'pending' ? { kind: 'pending' as const, title: 'تم الدفع، جارٍ تسليم طلبك', text: 'لحظات قليلة وتظهر منتجاتك في حسابك.' }
    : paid && o.fulfillment_status === 'fulfilled' ? { kind: 'success' as const, title: 'تم الدفع وتسليم طلبك', text: 'منتجاتك جاهزة في حسابك.' }
    : paid ? { kind: 'warning' as const, title: 'تم الدفع لكن تعذّر التسليم تلقائيًا', text: 'لا تقلق، حقك محفوظ. تواصل معنا وسنعالج الطلب أو نسترد المبلغ.' }
    : o.payment_status === 'refunded' ? { kind: 'refund' as const, title: 'تم استرداد المبلغ', text: 'تم استرداد مبلغ هذا الطلب.' }
    : { kind: 'error' as const, title: 'فشلت عملية الدفع', text: 'لم يتم خصم أي مبلغ لهذا الطلب.' };

  return (
    <div className="mx-auto max-w-lg space-y-4">
      {waiting && <AutoRefresh />}
      <Stepper current={step as 1 | 2 | 3 | 4} />
      <div className="card anim-rise flex flex-col items-center gap-3 p-6 text-center" role="status" aria-live="polite" aria-busy={waiting}>
        <StatusIcon kind={view.kind} />
        <h1 className="text-xl font-bold">{view.title}</h1>
        <p className="max-w-sm text-sm text-ink-2">{view.text}</p>
        {o.payment_status === 'pending' && <Link href={`/pay/${o.id}`} className="btn-ghost">لم أُكمل الدفع، العودة لصفحة الدفع</Link>}
        {paid && o.fulfillment_status === 'fulfilled' && <Link href="/account/products" className="btn mt-1">عرض منتجي</Link>}
        {paid && o.fulfillment_status === 'failed' && (
          <div className="mt-1 space-y-1 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
            <p>{SITE.email} — ديسكورد: {SITE.discord}</p><p className="select-all text-xs" dir="ltr">{o.id}</p>
          </div>)}
      </div>
      <div className="card anim-rise space-y-1 p-4 text-sm" style={{ '--i': 1 } as React.CSSProperties}>
        <div className="flex justify-between"><span className="text-ink-2">المنتج</span><span>{o.product_name} × {o.quantity}</span></div>
        <div className="flex justify-between"><span className="text-ink-2">الإجمالي</span><span className="font-bold">{formatSAR(o.total_halalas)}</span></div>
        <div className="flex justify-between"><span className="text-ink-2">الدفع</span><span>{PAY_LABELS[o.payment_status]}</span></div>
        <div className="flex justify-between"><span className="text-ink-2">التسليم</span><span>{FULFIL_LABELS[o.fulfillment_status]}</span></div>
      </div>
    </div>
  );
}
