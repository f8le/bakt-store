'use client';
import Link from 'next/link';
import { HoldButton } from '../motion-controls';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

type Item = { id: string; preview: string; date: string; note: string | null; order_id?: string };
const STEP = 100;            // نعرض على دفعات: مئات الصفوف تبطئ الجوال
const fmt = (d: string) => new Date(d).toLocaleString('ar-SA-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' });

/** تبويبات المتاح/المباع مع بحث بآخر الخانات واختيار متعدد للحذف */
export default function InventoryItems({ available, sold, soldTotal }: { available: Item[]; sold: Item[]; soldTotal: number }) {
  const router = useRouter();
  const [tab, setTab] = useState<'available' | 'sold'>('available');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [bad, setBad] = useState(false);
  const [gone, setGone] = useState<Set<string>>(new Set());          // حُذفت للتو: تختفي فورًا قبل رد الخادم
  const [limit, setLimit] = useState(STEP);
  const left = useMemo(() => available.filter((i) => !gone.has(i.id)), [available, gone]);
  const list = tab === 'available' ? left : sold;
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? list.filter((i) => i.preview.toLowerCase().includes(t) || (i.note ?? '').toLowerCase().includes(t)) : list;
  }, [list, q]);
  const allSel = tab === 'available' && shown.length > 0 && shown.every((i) => sel.has(i.id));

  async function removeSelected() {
    if (!sel.size) return;
    const ids = [...sel].slice(0, 500);
    setBusy(true); setMsg(''); setBad(false); setGone(new Set([...gone, ...ids]));
    const r = await fetch('/api/admin/inventory', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }) }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    setBusy(false);
    if (!r?.ok) { setGone(gone); setBad(true); return setMsg(d?.error ?? 'تعذّر الحذف'); }
    setSel(new Set([...sel].filter((x) => !ids.includes(x)))); setMsg(`حُذف ${d.deleted} عنصر`); router.refresh();
  }

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 p-3">
        <div className="flex rounded-lg border border-neutral-200 p-0.5 text-sm" role="tablist">
          {(['available', 'sold'] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => { setTab(t); setSel(new Set()); setMsg(''); }}
              className={`rounded-md px-3 py-1.5 ${tab === t ? 'bg-brand font-semibold text-brand-ink' : 'text-neutral-500 hover:text-neutral-900'}`}>
              {t === 'available' ? `المتاح (${left.length})` : `المباع (${soldTotal})`}
            </button>
          ))}
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث بآخر الخانات أو الملاحظة" className="input w-full max-w-60 py-1.5 text-sm" />
      </div>

      {tab === 'available' && left.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-neutral-50 px-3 py-2 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={allSel}
            onChange={(e) => setSel(e.target.checked ? new Set(shown.map((i) => i.id)) : new Set())} /> تحديد الكل{q && ' (المعروض)'}</label>
          {sel.size > 0 && <HoldButton disabled={busy} hint={`حذف ${sel.size} عنصر من المخزون المتاح نهائيًا`} onConfirm={removeSelected} className="px-3 py-1">{busy ? '…' : `حذف المحدد (${sel.size})`}</HoldButton>}
        </div>
      )}
      {msg && <p role="status" className={`px-3 py-2 text-sm ${bad ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>{msg}</p>}

      {shown.length === 0 ? <p className="p-8 text-center text-sm text-neutral-500">{q ? 'لا نتائج.' : tab === 'available' ? 'لا عناصر متاحة. أضف مخزونًا من الأعلى.' : 'لا مبيعات بعد.'}</p> : (
        <div className="max-h-[32rem] overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-surface text-xs text-neutral-500"><tr>
              {tab === 'available' && <th className="w-10 p-2" />}
              <th className="w-12 p-2 text-start">#</th><th className="p-2 text-start">العنصر</th>
              <th className="p-2 text-start">{tab === 'available' ? 'أُضيف' : 'بِيع'}</th><th className="hidden p-2 text-start sm:table-cell">الدفعة</th>
              {tab === 'sold' && <th className="p-2 text-start">الطلب</th>}
            </tr></thead>
            <tbody className="divide-y">
              {shown.slice(0, limit).map((i, k) => (
                <tr key={i.id} className={sel.has(i.id) ? 'bg-red-50/60' : 'hover:bg-neutral-50'}>
                  {tab === 'available' && <td className="p-2 text-center"><input type="checkbox" aria-label={`تحديد ${i.preview}`} checked={sel.has(i.id)}
                    onChange={(e) => { const s = new Set(sel); if (e.target.checked) s.add(i.id); else s.delete(i.id); setSel(s); }} /></td>}
                  <td className="p-2 tabular-nums text-neutral-400">{k + 1}</td>
                  <td className="p-2"><code dir="ltr" className="rounded bg-neutral-100 px-1.5 py-0.5">{i.preview}</code></td>
                  <td className="whitespace-nowrap p-2 text-xs text-neutral-500">{fmt(i.date)}</td>
                  <td className="hidden max-w-40 truncate p-2 text-xs text-neutral-500 sm:table-cell">{i.note ?? '—'}</td>
                  {tab === 'sold' && <td className="p-2"><Link href={`/admin/orders/${i.order_id}`} className="text-accent" dir="ltr">{String(i.order_id).slice(0, 8)}</Link></td>}
                </tr>
              ))}
            </tbody>
          </table>
          {shown.length > limit && <button type="button" onClick={() => setLimit(limit + STEP)} className="w-full p-3 text-sm font-semibold text-accent">عرض المزيد ({shown.length - limit})</button>}
        </div>
      )}
      <p className="border-t border-neutral-200 px-3 py-2 text-xs text-neutral-500">تُعرض آخر 3 خانات فقط من كل عنصر لحمايته.{tab === 'sold' && sold.length < soldTotal && ` يُعرض آخر ${sold.length} مبيع.`}</p>
    </section>
  );
}
