import Link from 'next/link';
import { Suspense } from 'react';
import { getInventorySummary, requireAdminPage } from '@/lib/admin-data';
import EmptyState from '@/components/ui/EmptyState';
import { SkeletonRegion, TableSkeleton } from '@/components/ui/Skeletons';

export const dynamic = 'force-dynamic';

async function Content() {
  const rows = await getInventorySummary();
  if (rows.length === 0) return <EmptyState title="لا منتجات" text="أضف منتجًا أولًا ثم أدِر مخزونه من هنا." href="/admin/products/new" action="+ منتج جديد" />;
  return (
    <div className="card anim-fade overflow-x-auto">
      <table className="table-hover w-full text-sm">
        <thead className="bg-surface-2 text-ink-2"><tr><th className="p-3 text-start">المنتج</th><th className="text-start">المتاح</th><th className="text-start">المباع</th><th /></tr></thead>
        <tbody className="divide-y">
          {rows.map((r) => (
            <tr key={r.product_id}>
              <td className="p-3 font-medium">{r.name}{!r.is_active && <span className="ms-2 text-xs text-ink-3">(موقوف)</span>}</td>
              <td className={Number(r.available) === 0 ? 'font-bold text-red-400' : ''}>{Number(r.available)}</td><td>{Number(r.sold)}</td>
              <td className="p-3"><Link href={`/admin/inventory/${r.product_id}`} className="text-link hover:underline">إدارة</Link></td>
            </tr>))}
        </tbody>
      </table>
    </div>
  );
}

export default async function InventoryIndex() {
  await requireAdminPage('/admin/inventory');
  return (
    <div className="space-y-4">
      <h1 className="anim-rise text-2xl font-bold">المخزون</h1>
      <Suspense fallback={<SkeletonRegion><TableSkeleton rows={4} /></SkeletonRegion>}><Content /></Suspense>
    </div>
  );
}
