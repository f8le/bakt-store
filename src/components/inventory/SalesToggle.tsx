'use client';
import Icon from '@/components/Icon';
import type React from 'react';
import { useRouter } from 'next/navigation';
import { InkTrack, inkMotion } from '../motion-controls';
import { useState } from 'react';

const patch = (id: string, body: object) => fetch(`/api/admin/products/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  .then(async (r) => { if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'تعذّر الحفظ'); });

/** مفتاح فتح/إغلاق البيع يدويًا. compact للجداول */
export function SalesToggle({ id, paused, compact = false, onChange }: { id: string; paused: boolean; compact?: boolean; onChange?: (paused: boolean) => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [on, setOn] = useState(!paused);
  // يُعكس فورًا بضغطة ثانية، فلا نافذة تأكيد
  async function toggle(e: React.MouseEvent<HTMLButtonElement>) {
    const next = !on;
    inkMotion(e.currentTarget.querySelector('.ink'), next);
    setBusy(true); setOn(next); onChange?.(!next);
    try { await patch(id, { sales_paused: !next }); router.refresh(); }
    catch (e) { setOn(!next); onChange?.(next); alert(e instanceof Error ? e.message : 'تعذّر الحفظ'); }
    finally { setBusy(false); }
  }
  return (
    <button type="button" role="switch" aria-checked={on} disabled={busy} onClick={toggle} title={on ? 'إغلاق البيع: سيظهر المنتج «غير متوفر»' : 'فتح البيع'}
      className={`inline-flex items-center gap-2 rounded-full text-sm font-semibold transition disabled:opacity-60 ${compact ? '' : 'border border-neutral-200 bg-surface px-3 py-1.5'}`}>
      <InkTrack on={on} />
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
      {state === 'ok' && !dirty && <span className="inline-flex items-center gap-1 text-xs text-green-700"><Icon name="check" className="h-3.5 w-3.5" /> حُفظ</span>}
      {state === 'err' && <span className="text-xs text-red-600">رقم من 0 إلى 100000</span>}
    </form>
  );
}
