'use client';
import { useRouter } from 'next/navigation';
import { HoldButton } from './motion-controls';
import { useState } from 'react';

/** حظر/رفع الحظر وتغيير الصلاحية لعميل (الأدمن فقط؛ السيرفر يتحقق) */
export default function CustomerActions({ id, role, banned, self, owner }: { id: string; role: 'customer' | 'admin'; banned: boolean; self: boolean; owner: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');

  async function patch(body: Record<string, unknown>) {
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
      {owner && <div className="space-y-2">
        <h3 className="text-sm font-semibold">الصلاحية</h3>
        {role === 'admin'
          ? <HoldButton disabled={busy} hint="لن يستطيع دخول لوحة الإدارة" onConfirm={() => patch({ role: 'customer' })}>إزالة صلاحية المشرف</HoldButton>
          : <HoldButton tone="brand" disabled={busy || banned} hint="سيصل لكل لوحة الإدارة" onConfirm={() => patch({ role: 'admin' })}>ترقية إلى مشرف</HoldButton>}
        <p className="text-xs text-neutral-500">المشرف يرى كل البيانات ويعدّلها. لا تمنحها إلا لمن تثق به. آخر مشرف لا يمكن إزالته. لو تبي تعطيه أقسام محددة، أضفه من صفحة الموظفين.</p>
      </div>}
      <div className={owner ? 'space-y-2 border-t border-neutral-200 pt-4' : 'space-y-2'}>
        <h3 className="text-sm font-semibold">الحظر</h3>
        {banned
          ? <HoldButton tone="brand" disabled={busy} onConfirm={() => patch({ is_banned: false })}>رفع الحظر</HoldButton>
          : role === 'admin' ? <p className="text-xs text-neutral-500">لا يمكن حظر مشرف. أزل صلاحيته أولًا.</p> : (
            <div className="space-y-2">
              <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} className="input py-2 text-sm" placeholder="سبب الحظر (اختياري، يظهر لك فقط)" />
              <HoldButton disabled={busy} hint="يُمنع من الشراء والتقييم" onConfirm={() => patch({ is_banned: true, ban_reason: reason.trim() || null })}>حظر العميل</HoldButton>
            </div>
          )}
        <p className="text-xs text-neutral-500">المحظور يدخل حسابه ويرى منتجاته المدفوعة، لكنه لا يشتري ولا يكتب تقييمات.</p>
      </div>
      {err && <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</p>}
    </section>
  );
}
