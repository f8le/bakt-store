'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

const patch = (id: string, body: object) => fetch(`/api/admin/products/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  .then(async (r) => { if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'تعذّر الحفظ'); });

/** مفتاح فتح/إغلاق البيع يدويًا. compact للجداول */
export function SalesToggle({ id, paused, compact = false }: { id: string; paused: boolean; compact?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [on, setOn] = useState(!paused);
  async function toggle() {
    const next = !on;
    if (!next && !confirm('إغلاق البيع؟ سيظهر المنتج للعملاء «غير متوفر» حتى تفتحه.')) return;
    setBusy(true); setOn(next);
    try { await patch(id, { sales_paused: !next }); router.refresh(); }
    catch (e) { setOn(!next); alert(e instanceof Error ? e.message : 'تعذّر الحفظ'); }
    finally { setBusy(false); }
  }
  return (
    <button type="button" role="switch" aria-checked={on} disabled={busy} onClick={toggle}
      className={`inline-flex items-center gap-2 rounded-full text-sm font-semibold transition disabled:opacity-60 ${compact ? '' : 'border border-neutral-200 bg-surface px-3 py-1.5'}`}>
      <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${on ? 'bg-brand' : 'bg-neutral-300'}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? 'end-0.5' : 'start-0.5'}`} />
      </span>
      <span className={on ? 'text-accent' : 'text-neutral-500'}>{on ? 'البيع مفتوح' : 'البيع مغلق'}</span>
    </button>
  );
}

/** حد التنبيه للمخزون المنخفض */
export function ThresholdEditor({ id, value }: { id: string; value: number }) {
  const router = useRouter();
  const [v, setV] = useState(String(value));
  const [state, setState] = useState<'' | 'busy' | 'ok' | 'err'>('');
  const dirty = Number(v) !== value;
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0 || n > 100000) return setState('err');
    setState('busy');
    try { await patch(id, { low_stock_threshold: n }); setState('ok'); router.refresh(); } catch { setState('err'); }
  }
  return (
    <form onSubmit={save} className="flex flex-wrap items-center gap-2 text-sm">
      <label htmlFor={`th-${id}`} className="text-neutral-600">نبّهني عندما يصل المتاح إلى</label>
      <span className="w-24"><input id={`th-${id}`} value={v} onChange={(e) => { setV(e.target.value.replace(/\D/g, '')); setState(''); }} inputMode="numeric" maxLength={6} className="input py-1.5 text-center" /></span>
      <button disabled={!dirty || state === 'busy'} className="btn-ghost px-3 py-1.5 disabled:opacity-40">{state === 'busy' ? '…' : 'حفظ'}</button>
      {state === 'ok' && !dirty && <span className="text-xs text-green-700">✓ حُفظ</span>}
      {state === 'err' && <span className="text-xs text-red-600">رقم من 0 إلى 100000</span>}
    </form>
  );
}
