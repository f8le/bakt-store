import type { Metadata } from 'next';
import Link from 'next/link';
import { requirePageUser } from '@/lib/auth';
import EmptyState from '@/components/EmptyState';
import SecretReveal from '@/components/SecretReveal';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'منتجاتي', robots: { index: false } };

type Item = { order_id: string; product_name: string; secret: string; instructions: string | null; delivered_at: string };

export default async function MyProducts() {
  const { sb } = await requirePageUser('/account/products');
  const { data } = await sb.rpc('my_deliveries'); // مقيّدة بـ auth.uid() وطلب مدفوع
  const items = (data ?? []) as Item[];
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-bold">منتجاتي</h1><Link href="/account" className="text-sm text-accent">حسابي</Link></div>
      {items.length === 0 ? <EmptyState image="/illustrations/empty-products.webp" width={176} height={136} title="لا توجد منتجات بعد">بعد الشراء تجد أكوادك وحساباتك هنا.</EmptyState> : items.map((it, i) => (
        <div key={`${it.order_id}-${i}`} className="card space-y-3 p-4">
          <div className="font-bold">{it.product_name}</div>
          <SecretReveal value={it.secret} />
          {it.instructions && <p className="whitespace-pre-wrap rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{it.instructions}</p>}
          <Link href={`/orders/${it.order_id}`} className="text-xs text-neutral-500 hover:text-accent">تفاصيل الطلب</Link>
        </div>
      ))}
    </div>
  );
}
