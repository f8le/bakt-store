import { getSettingsAdmin, listProductsAdmin, requireAdminPage } from '@/lib/admin-data';
import { readGuide } from '@/lib/store-content';
import GuideForm from '@/components/GuideForm';

export const dynamic = 'force-dynamic';
export default async function GuideAdmin() {
  await requireAdminPage('/admin/guide');
  const [s, products] = await Promise.all([getSettingsAdmin(), listProductsAdmin()]);
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">شرح التفعيل</h1>
      <GuideForm initial={readGuide(s.guide)} products={products.map((p) => ({ id: p.id, name: p.name }))} />
    </div>
  );
}
