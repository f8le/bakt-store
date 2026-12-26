import Link from 'next/link';
import { listCategoriesAdmin, listProductsAdmin, requireAdminPage } from '@/lib/admin-data';
import Icon from '@/components/Icon';
import ProductList from '@/components/ProductList';

export const dynamic = 'force-dynamic';

export default async function AdminProducts({ searchParams }: { searchParams: Promise<{ q?: string; f?: string }> }) {
  await requireAdminPage('/admin/products', 'products');
  const [products, cats, sp] = await Promise.all([listProductsAdmin(), listCategoriesAdmin(), searchParams]);
  const cat = new Map(cats.map((c) => [c.id, c.name as string]));
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3"><h1 className="text-2xl font-bold">المنتجات</h1>
        <Link href="/admin/products/new" className="btn px-4 py-2.5"><Icon name="plus" className="h-5 w-5" />منتج جديد</Link></div>
      <ProductList q={String(sp.q ?? '').slice(0, 60)} f={String(sp.f ?? '')}
        products={products.map(({ created_at: _, category_id, ...p }) => ({ ...p, category: category_id ? cat.get(category_id) ?? null : null }))} />
    </div>
  );
}
