import { formatSAR } from '@/lib/format';
import { listCouponsAdmin, listProductsAdmin, requireAdminPage } from '@/lib/admin-data';
import { CouponForm, CouponToggle } from '@/components/CouponForm';
import { DeleteButton } from '@/components/AdminButtons';

export const dynamic = 'force-dynamic';
export default async function Coupons() {
  await requireAdminPage('/admin/coupons', 'coupons');
  const [rows, products] = await Promise.all([listCouponsAdmin(), listProductsAdmin()]);
  const now = Date.now();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">الكوبونات</h1>
        <p className="text-sm text-neutral-500">خصم بمبلغ ثابت أو بالنسبة. الطلب المعلّق يحجز الكوبون 30 دقيقة، والاستخدامات المعروضة هي الطلبات المدفوعة.</p>
      </div>
      <CouponForm products={products.map((p) => ({ id: p.id, name: p.name }))} />
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-neutral-500"><tr><th className="p-3 text-start">الكود</th><th className="text-start">الخصم</th><th className="text-start">الاستخدام</th><th className="text-start">ينتهي</th><th className="text-start">النطاق</th><th className="text-start">الحالة</th><th /></tr></thead>
          <tbody className="divide-y">
            {rows.map((c) => {
              const expired = !!c.expires_at && new Date(c.expires_at).getTime() <= now;
              const usedUp = c.max_uses !== null && Number(c.used_paid) >= c.max_uses;
              return (
                <tr key={c.id} className="align-top">
                  <td className="p-3 font-mono font-bold" dir="ltr">{c.code}</td>
                  <td className="p-3">{c.percent ? `${c.percent}%` : formatSAR(c.amount_halalas ?? 0)}</td>
                  <td className="p-3">{Number(c.used_paid)}{c.max_uses !== null && ` / ${c.max_uses}`}{c.once_per_customer && <div className="text-xs text-neutral-500">مرة لكل عميل</div>}</td>
                  <td className="whitespace-nowrap p-3 text-xs">{c.expires_at ? new Date(c.expires_at).toLocaleString('ar-SA-u-nu-latn') : '—'}</td>
                  <td className="max-w-xs p-3 text-xs">{c.applies_to_all ? 'كل المتجر' : (c.product_names ?? []).join('، ')}{c.for_user && <div className="text-neutral-500">خاص بـ {c.for_user}</div>}</td>
                  <td className="p-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs ${c.is_active && !expired && !usedUp ? 'bg-green-50 text-green-700' : 'bg-neutral-100 text-neutral-500'}`}>
                      {!c.is_active ? 'موقوف' : expired ? 'منتهٍ' : usedUp ? 'مستنفد' : 'فعّال'}
                    </span>
                  </td>
                  <td className="flex gap-3 whitespace-nowrap p-3">
                    <CouponToggle id={c.id} active={c.is_active} />
                    {Number(c.used_paid) === 0 && <DeleteButton url={`/api/admin/coupons/${c.id}`} confirmText={`حذف الكوبون ${c.code}؟`} />}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-neutral-500">لا توجد كوبونات.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
