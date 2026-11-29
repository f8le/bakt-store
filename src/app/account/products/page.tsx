import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { requirePageUser } from '@/lib/auth';
import type { userClient } from '@/lib/supabase/server';
import SecretReveal from '@/components/SecretReveal';
import Reveal from '@/components/motion/Reveal';
import EmptyState from '@/components/ui/EmptyState';
import { CardListSkeleton, SkeletonRegion } from '@/components/ui/Skeletons';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'منتجاتي', robots: { index: false } };
type SB = Awaited<ReturnType<typeof userClient>>;
type Item = { order_id: string; product_name: string; secret: string; instructions: string | null; delivered_at: string };

async function Items({ sb }: { sb: SB }) {
  const { data } = await sb.rpc('my_deliveries');   // مقيّدة بـ auth.uid() وطلب مدفوع
  const items = (data ?? []) as Item[];
  if (items.length === 0) return <EmptyState title="لم تشترِ أي منتج بعد" text="منتجاتك المشتراة وبياناتها تظهر هنا بعد تأكيد الدفع." href="/products" action="تصفّح المنتجات" />;
  return (
    <>
      {items.map((it, n) => (
        <Reveal key={`${it.order_id}-${n}`} index={n}>
          <div className="card space-y-3 p-4">
            <div className="font-bold">{it.product_name}</div>
            <SecretReveal value={it.secret} />
            {it.instructions && <p className="whitespace-pre-wrap rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">{it.instructions}</p>}
            <Link href={`/orders/${it.order_id}`} className="text-xs text-ink-2 transition-colors hover:text-link">تفاصيل الطلب</Link>
          </div>
        </Reveal>
      ))}
    </>
  );
}

export default async function MyProducts() {
  const { sb } = await requirePageUser('/account/products');
  return (
    <div className="space-y-4">
      <div className="anim-rise flex items-center justify-between"><h1 className="text-2xl font-bold">منتجاتي</h1><Link href="/account" className="text-sm text-link hover:underline">حسابي</Link></div>
      <Suspense fallback={<SkeletonRegion label="جارٍ تحميل منتجاتك…"><CardListSkeleton n={3} /></SkeletonRegion>}><Items sb={sb} /></Suspense>
    </div>
  );
}
