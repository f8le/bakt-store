import { listCategoriesAdmin, listSlidesAdmin, requireAdminPage } from '@/lib/admin-data';
import BannerEditor from '@/components/BannerEditor';

export const dynamic = 'force-dynamic';
export default async function Banner() {
  await requireAdminPage('/admin/banner', 'banner');
  const [slides, cats] = await Promise.all([listSlidesAdmin(), listCategoriesAdmin()]);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">البانرات</h1>
        <p className="text-sm text-neutral-500">البانر العلوي للرئيسية، وبانرات عريضة بين صفوف الأقسام.</p>
      </div>
      <BannerEditor slides={slides} categories={cats.map((c) => ({ id: c.id, name: c.name }))} />
    </div>
  );
}
