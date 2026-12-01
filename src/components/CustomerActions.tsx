'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

/** حظر/رفع الحظر وتغيير الصلاحية لعميل (الأدمن فقط؛ السيرفر يتحقق) */
export default function CustomerActions({ id, role, banned, self }: { id: string; role: 'customer' | 'admin'; banned: boolean; self: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');

  async function patch(body: Record<string, unknown>, confirmText: string) {
    if (!confirm(confirmText)) return;
    setBusy(true); setErr('');
    const r = await fetch(`/api/admin/customers/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setErr(d.error ?? 'تعذّر التنفيذ');
    router.refresh();
  }

  if (self) return <p className="card p-4 text-sm text-neutral-500">هذا حسابك. لا يمكنك حظره أو تغيير صلاحيته بنفسك.</p>;
  return (
    <section className="card space-y-4 p-4">
      <h2 className="font-bold">الإجراءات</h2>
      <div className="space-y-2">
        <h3 className="text-sm font-semibold">الصلاحية</h3>
        {role === 'admin'
          ? <button disabled={busy} onClick={() => patch({ role: 'customer' }, 'إزالة صلاحية المشرف؟ لن يستطيع دخول لوحة الإدارة.')} className="btn-ghost">إزالة صلاحية المشرف</button>
          : <button disabled={busy || banned} onClick={() => patch({ role: 'admin' }, 'ترقية هذا الحساب لمشرف؟ سيصل لكل لوحة الإدارة: الطلبات والعملاء والمخزون وأكواده.')} className="btn-ghost">ترقية إلى مشرف</button>}
        <p className="text-xs text-neutral-500">المشرف يرى كل البيانات ويعدّلها. لا تمنحها إلا لمن تثق به. آخر مشرف لا يمكن إزالته.</p>
      </div>
      <div className="space-y-2 border-t border-neutral-200 pt-4">
        <h3 className="text-sm font-semibold">الحظر</h3>
        {banned
          ? <button disabled={busy} onClick={() => patch({ is_banned: false }, 'رفع الحظر عن هذا العميل؟')} className="btn-ghost">رفع الحظر</button>
          : role === 'admin' ? <p className="text-xs text-neutral-500">لا يمكن حظر مشرف. أزل صلاحيته أولًا.</p> : (
            <div className="space-y-2">
              <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} className="input py-2 text-sm" placeholder="سبب الحظر (اختياري، يظهر لك فقط)" />
              <button disabled={busy} onClick={() => patch({ is_banned: true, ban_reason: reason.trim() || null }, 'حظر هذا العميل من الشراء والتقييم؟')}
                className="btn-ghost border-red-300 text-red-600">حظر العميل</button>
            </div>
          )}
        <p className="text-xs text-neutral-500">المحظور يدخل حسابه ويرى منتجاته المدفوعة، لكنه لا يشتري ولا يكتب تقييمات.</p>
      </div>
      {err && <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</p>}
    </section>
  );
}
