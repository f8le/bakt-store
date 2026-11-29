import Link from 'next/link';
import { Suspense } from 'react';
import { formatSAR, TYPE_LABELS } from '@/lib/format';
import { listCategoriesAdmin, listProductsAdmin, requireAdminPage } from '@/lib/admin-data';
import { CategoryAdd, DeleteButton } from '@/components/AdminButtons';
import EmptyState from '@/components/ui/EmptyState';
import { SkeletonRegion, TableSkeleton } from '@/components/ui/Skeletons';

export const dynamic = 'force-dynamic';

async function Content() {
  const [products, cats] = await Promise.all([listProductsAdmin(), listCategoriesAdmin()]);
  return (
    <>
      {products.length === 0 ? <EmptyState title="لا منتجات بعد" text="أضف أول منتج ثم أضف له مخزونًا." href="/admin/products/new" action="+ منتج جديد" /> : (
        <div className="card anim-fade overflow-x-auto">
          <table className="table-hover w-full text-sm">
            <thead className="bg-surface-2 text-ink-2"><tr><th className="p-3 text-start">المنتج</th><th className="text-start">النوع</th><th className="text-start">السعر</th><th className="text-start">المتاح</th><th className="text-start">الحالة</th><th /></tr></thead>
            <tbody className="divide-y">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="p-3 font-medium">{p.name}</td><td>{TYPE_LABELS[p.product_type]}</td><td>{formatSAR(p.price_halalas)}</td>
                  <td className={p.available === 0 ? 'font-bold text-red-400' : ''}><Link href={`/admin/inventory/${p.id}`} className="underline">{p.available}</Link></td>
                  <td>{p.is_active ? <span className="text-green-400">نشط</span> : <span className="text-ink-3">موقوف</span>}</td>
                  <td className="flex gap-3 whitespace-nowrap p-3"><Link href={`/admin/products/${p.id}`} className="text-link hover:underline">تعديل</Link>
                    <DeleteButton url={`/api/admin/products/${p.id}`} confirmText={`حذف «${p.name}»؟ سيختفي من المتجر وتبقى سجلات طلباته.`} /></td>
                </tr>))}
            </tbody>
          </table>
        </div>)}
      <section className="card space-y-3 p-4">
        <h2 className="font-bold">التصنيفات</h2>
        <div className="flex flex-wrap gap-2">{cats.map((c) => <span key={c.id} className="flex items-center gap-2 rounded-full bg-surface-2 px-3 py-1 text-sm">{c.name}<DeleteButton url={`/api/admin/categories/${c.id}`} confirmText={`حذف التصنيف «${c.name}»؟`} label="×" /></span>)}</div>
        <CategoryAdd />
      </section>
    </>
  );
}

export default async function AdminProducts() {
  await requireAdminPage('/admin/products');
  return (
    <div className="space-y-6">
      <div className="anim-rise flex items-center justify-between"><h1 className="text-2xl font-bold">المنتجات</h1><Link href="/admin/products/new" className="btn !py-2 text-sm">+ منتج جديد</Link></div>
      <Suspense fallback={<SkeletonRegion><TableSkeleton /></SkeletonRegion>}><Content /></Suspense>
    </div>
  );
}
