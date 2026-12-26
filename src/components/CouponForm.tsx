'use client';
import { useRouter } from 'next/navigation';
import { Switch } from './motion-controls';
import { useState } from 'react';

type P = { id: string; name: string };

export function CouponForm({ products }: { products: P[] }) {
  const router = useRouter();
  const [scope, setScope] = useState<'all' | 'some'>('all');
  const [kind, setKind] = useState<'amount' | 'percent'>('amount');
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget; const f = new FormData(form);
    const value = Number(f.get('amount'));
    const exp = String(f.get('expires') || '');
    const max = String(f.get('max_uses') || '');
    if (scope === 'some' && picked.length === 0) return setMsg({ ok: false, t: 'اختر منتجًا واحدًا على الأقل' });
    setBusy(true); setMsg(null);
    const r = await fetch('/api/admin/coupons', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      code: String(f.get('code')), ...(kind === 'percent' ? { percent: value } : { amount_halalas: Math.round(value * 100) }),
      expires_at: exp ? new Date(exp).toISOString() : null,                // التاريخ بتوقيت جهازك
      max_uses: max ? Number(max) : null, once_per_customer: f.get('once') === 'on',
      product_ids: scope === 'some' ? picked : [],
    }) });
    const d = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) return setMsg({ ok: false, t: d.error ?? 'تعذّر إنشاء الكوبون' });
    setMsg({ ok: true, t: 'تم إنشاء الكوبون' }); form.reset(); setPicked([]); setScope('all'); router.refresh();
  }

  return (
    <form onSubmit={submit} className="card space-y-4 p-4">
      <h2 className="font-bold">كوبون جديد</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm"><span>الكود</span>
          <input name="code" required pattern="[A-Za-z0-9_\-]{3,30}" maxLength={30} dir="ltr" className="input font-mono uppercase" placeholder="SAVE10" />
          <span className="block text-xs text-neutral-500">حروف إنجليزية وأرقام و _ - (3 إلى 30). الأكواد الطويلة أصعب في التخمين.</span></label>
        <div className="space-y-1 text-sm"><label htmlFor="coupon-amount">الخصم</label>
          <div className="flex gap-2">
            <input id="coupon-amount" key={kind} name="amount" type="number" required min={1} max={kind === 'percent' ? 90 : 100000} step={kind === 'percent' ? 1 : 0.01} className="input min-w-0 flex-1" placeholder={kind === 'percent' ? '15' : '10'} />
            <select aria-label="نوع الخصم" value={kind} onChange={(e) => setKind(e.target.value as 'amount' | 'percent')} className="input !w-24 shrink-0"><option value="amount">ر.س</option><option value="percent">%</option></select>
          </div></div>
        <label className="space-y-1 text-sm"><span>ينتهي في (اختياري)</span>
          <input name="expires" type="datetime-local" className="input" /></label>
        <label className="space-y-1 text-sm"><span>حد الاستخدام الإجمالي (اختياري)</span>
          <input name="max_uses" type="number" min={1} step={1} className="input" placeholder="بلا حد" /></label>
      </div>
      <Switch name="once" label="مرة واحدة لكل عميل" />
      <fieldset className="space-y-2 text-sm">
        <legend className="mb-1">يعمل على</legend>
        <div className="flex gap-4">
          <label className="flex items-center gap-2"><input type="radio" checked={scope === 'all'} onChange={() => setScope('all')} /> كل المتجر</label>
          <label className="flex items-center gap-2"><input type="radio" checked={scope === 'some'} onChange={() => setScope('some')} /> منتجات محددة</label>
        </div>
        {scope === 'some' && (
          <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-neutral-200 p-3">
            {products.map((p) => (
              <label key={p.id} className="flex items-center gap-2">
                <input type="checkbox" checked={picked.includes(p.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, p.id] : picked.filter((x) => x !== p.id))} /> {p.name}
              </label>
            ))}
            {products.length === 0 && <p className="text-neutral-500">لا توجد منتجات.</p>}
          </div>
        )}
        <p className="text-xs text-neutral-500">الخصم لا يتجاوز قيمة المنتجات المشمولة في السلة، ويبقى الإجمالي 1 ر.س على الأقل.</p>
      </fieldset>
      {msg && <p role="status" className={`rounded-lg p-2 text-sm ${msg.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{msg.t}</p>}
      <button className="btn" disabled={busy}>{busy ? '…' : 'إنشاء الكوبون'}</button>
    </form>
  );
}

export function CouponToggle({ id, active }: { id: string; active: boolean }) {
  const router = useRouter(); const [busy, setBusy] = useState(false);
  return (
    <button disabled={busy} className="text-sm text-accent hover:underline disabled:opacity-50" onClick={async () => {
      setBusy(true);
      const r = await fetch(`/api/admin/coupons/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_active: !active }) });
      if (!r.ok) alert((await r.json().catch(() => ({}))).error ?? 'تعذّر التحديث');
      setBusy(false); router.refresh();
    }}>{active ? 'إيقاف' : 'تفعيل'}</button>
  );
}
