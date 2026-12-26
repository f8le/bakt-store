import Link from 'next/link';
import { listReviewsAdmin, requireAdminPage } from '@/lib/admin-data';
import { DeleteButton } from '@/components/AdminButtons';
import Stars from '@/components/Stars';

export const dynamic = 'force-dynamic';
export default async function Reviews() {
  await requireAdminPage('/admin/reviews', 'reviews');
  const rows = await listReviewsAdmin();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">التقييمات</h1>
        <p className="text-sm text-neutral-500">تُنشر مباشرة. احذف المسيء منها؛ الحذف نهائي ويُسجَّل في السجل. (آخر 200)</p>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-neutral-500"><tr><th className="p-3 text-start">المنتج</th><th className="text-start">العميل</th><th className="text-start">التقييم</th><th className="text-start">التعليق</th><th className="text-start">التاريخ</th><th /></tr></thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.id} className="align-top">
                <td className="p-3">{r.products ? <Link href={`/products/${r.products.slug}`} className="text-accent">{r.products.name}</Link> : '—'}</td>
                <td className="p-3">{r.profiles?.full_name || 'عميل'}</td>
                <td className="whitespace-nowrap p-3"><Stars value={r.rating} className="h-3.5 w-3.5" /></td>
                <td className="max-w-md whitespace-pre-wrap break-words p-3 text-neutral-700">{r.comment ?? <span className="text-neutral-400">—</span>}</td>
                <td className="whitespace-nowrap p-3 text-xs text-neutral-500">{new Date(r.created_at).toLocaleString('ar-SA-u-nu-latn')}</td>
                <td className="p-3"><DeleteButton url={`/api/admin/reviews/${r.id}`} confirmText="حذف هذا التقييم نهائيًا؟" /></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-neutral-500">لا توجد تقييمات بعد.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
