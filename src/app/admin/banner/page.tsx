import { listSlidesAdmin, requireAdminPage } from '@/lib/admin-data';
import BannerEditor from '@/components/BannerEditor';

export const dynamic = 'force-dynamic';
export default async function Banner() {
  await requireAdminPage('/admin/banner');
  const slides = await listSlidesAdmin();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">البانر العلوي</h1>
        <p className="text-sm text-neutral-500">شرائح تتبدل تلقائيًا أعلى الصفحة الرئيسية (حتى 10). إن لم تضف أي شريحة ظاهرة يظهر البانر الافتراضي.</p>
      </div>
      <BannerEditor slides={slides} />
    </div>
  );
}
