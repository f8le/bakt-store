'use client';
import Link from 'next/link';
import { useState } from 'react';
import Icon from '../Icon';
import { ListTools, Thumb } from '../ListTools';
import { syncQuery, useQuickEdit } from '../useQuickEdit';
import InventoryAddForm from './InventoryAddForm';
import { SalesToggle } from './SalesToggle';
import { matches } from '@/lib/admin-list';
import { stockStatus, type StockStatus as Status } from '@/lib/stock-status';

export type StockRow = { id: string; name: string; image_url: string | null; is_active: boolean; sales_paused: boolean; allow_backorder: boolean;
  low_stock_threshold: number; available: number; sold: number; sold_30d: number; last_added: string; waiting: number };
const BADGE: Record<Status, [string, string]> = {
  ok: ['متوفر', 'bg-green-50 text-green-700'], low: ['منخفض', 'bg-amber-50 text-amber-900'], out: ['نفد', 'bg-red-50 text-red-700'],
  paused: ['البيع مغلق', 'bg-neutral-100 text-neutral-600'], backorder: ['بالطلب', 'bg-sky-50 text-sky-800'], hidden: ['المنتج موقوف', 'bg-neutral-100 text-neutral-500'],
};
const FILTERS: [string, string][] = [['', 'الكل'], ['out', 'نفد'], ['low', 'منخفض'], ['paused', 'مغلق']];

export default function InventoryList({ items, q: q0, f: f0 }: { items: StockRow[]; q: string; f: string }) {
  const { rows: raw, show } = useQuickEdit(items);
  const [q, setQ] = useState(q0);
  const [f, setF] = useState(FILTERS.some(([k]) => k === f0) ? f0 : '');
  const [adding, setAdding] = useState('');
  const rows = raw.map((r) => ({ ...r, status: stockStatus(r) }));
  // الصف المفتوح للإضافة يبقى ظاهرًا حتى لو خرج من التصفية بعد إضافة مخزونه
  const shown = rows.filter((r) => ((!f || r.status === f) && matches(q, r.name)) || r.id === adding);
  const units = rows.reduce((t, r) => t + (r.status === 'hidden' ? 0 : r.available), 0);

  if (!items.length) return <p className="card p-10 text-center text-neutral-500">أضف منتجًا أولًا.</p>;
  return (
    <div className="space-y-4">
      <p className="text-sm text-neutral-500">المتاح للبيع الآن: <b className="tabular-nums text-neutral-900">{units}</b> وحدة</p>
      <ListTools q={q} f={f} placeholder="ابحث باسم المنتج" onQ={(v) => { setQ(v); syncQuery({ q: v, f }); }} onF={(v) => { setF(v); syncQuery({ q, f: v }); }}
        filters={FILTERS.map(([k, label]) => [k, label, rows.filter((r) => !k || r.status === k).length])} />
      <ul className="card divide-y overflow-hidden">
        {shown.map((r) => {
          const [label, cls] = BADGE[r.status];
          const pct = Math.min(100, Math.round((r.available / Math.max(r.low_stock_threshold * 3, 1)) * 100));
          const open = adding === r.id;
          return (
            <li key={r.id} data-stock={r.id} className="p-3 sm:p-4">
              <div className="flex items-start gap-3">
                <Link href={`/admin/inventory/${r.id}`} tabIndex={-1} aria-label={`إدارة مخزون ${r.name}`}><Thumb src={r.image_url} name={r.name} /></Link>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <Link href={`/admin/inventory/${r.id}`} className="line-clamp-2 font-semibold leading-snug hover:text-accent">{r.name}</Link>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${cls}`}>{label}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="shrink-0 text-sm text-neutral-500">متاح <b className="text-lg tabular-nums text-neutral-900">{r.available}</b></span>
                    <div className="h-1.5 max-w-40 flex-1 overflow-hidden rounded-full bg-neutral-100" aria-hidden="true">
                      <div className={`h-full rounded-full transition-[width] duration-500 ${r.status === 'out' ? 'bg-red-500' : r.status === 'low' ? 'bg-amber-400' : 'bg-[var(--color-chart)]'}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <p className="text-xs text-neutral-500">بيع 30 يومًا: {r.sold_30d} · الكل: {r.sold} · آخر إضافة: {r.last_added}</p>
                  {r.waiting > 0 && <p className="text-xs font-semibold text-amber-900">⏳ {r.waiting} طلب مدفوع ينتظر الأكواد</p>}
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                {r.is_active ? <SalesToggle id={r.id} paused={r.sales_paused} compact onChange={(paused) => show(r.id, { sales_paused: paused })} /> : <span />}
                <div className="flex gap-2">
                  <Link href={`/admin/inventory/${r.id}`} className="btn-ghost">إدارة</Link>
                  <button type="button" aria-expanded={open} aria-label={`${open ? 'إغلاق إضافة' : 'إضافة'} أكواد ${r.name}`} onClick={() => setAdding(open ? '' : r.id)} className={open ? 'btn-ghost' : 'btn px-4 py-2 text-sm'}>
                    <Icon name={open ? 'x' : 'plus'} className="h-4 w-4" />{open ? 'إغلاق' : 'إضافة'}
                  </button>
                </div>
              </div>
              {open && <div className="pt-3"><InventoryAddForm productId={r.id} compact onAdded={(added, delivered) => { if (!delivered) show(r.id, { available: r.available + added, last_added: 'اليوم' }); }} /></div>}
            </li>
          );
        })}
        {!shown.length && <li className="p-10 text-center text-neutral-500">لا نتائج.</li>}
      </ul>
    </div>
  );
}
