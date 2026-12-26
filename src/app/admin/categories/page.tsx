import { listCategoriesFull, requireAdminPage } from '@/lib/admin-data';
import CategoryManager from '@/components/CategoryManager';

export const dynamic = 'force-dynamic';
export default async function Categories() {
  await requireAdminPage('/admin/categories', 'products');
  const cats = await listCategoriesFull();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">الأقسام</h1>
        <p className="text-sm text-neutral-500">تظهر كبطاقات وصفوف منتجات في الرئيسية، وكفلاتر في صفحة المنتجات.</p>
      </div>
      <CategoryManager categories={cats} />
    </div>
  );
}
