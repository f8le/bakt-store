'use client';
import Link from 'next/link';
import { useState } from 'react';
import Icon from './Icon';
import { DeleteButton } from './AdminButtons';
import { ListTools, Thumb } from './ListTools';
import { InkTrack, inkMotion } from './motion-controls';
import { patchProduct, syncQuery, useQuickEdit } from './useQuickEdit';
import { matches, toHalalas, toSar } from '@/lib/admin-list';
import { formatSAR, TYPE_LABELS } from '@/lib/format';

export type ProductRow = { id: string; slug: string; name: string; image_url: string | null; category: string | null; duration: string | null; product_type: string;
  price_halalas: number; compare_at_halalas: number | null; is_active: boolean; allow_backorder: boolean; available: number };
const TESTS: Record<string, (r: ProductRow) => boolean> = {
  '': () => true, on: (r) => r.is_active, off: (r) => !r.is_active, out: (r) => r.is_active && r.available === 0 && !r.allow_backorder,
};

export default function ProductList({ products, q: q0, f: f0 }: { products: ProductRow[]; q: string; f: string }) {
  const { rows, errors, edit } = useQuickEdit(products);
  const [q, setQ] = useState(q0);
  const [f, setF] = useState(f0 in TESTS ? f0 : '');
  const [menu, setMenu] = useState('');
  const [pricing, setPricing] = useState('');
  const n = (k: string) => rows.filter(TESTS[k]).length;
  const shown = rows.filter((r) => TESTS[f](r) && matches(q, `${r.name} ${r.category ?? ''} ${r.duration ?? ''} ${TYPE_LABELS[r.product_type] ?? ''}`));

  if (!products.length) return <p className="card p-10 text-center text-neutral-500">لا منتجات. أضف أول منتج.</p>;
  return (
    <div className="space-y-4">
      <ListTools q={q} f={f} placeholder="ابحث باسم المنتج أو القسم" onQ={(v) => { setQ(v); syncQuery({ q: v, f }); }} onF={(v) => { setF(v); syncQuery({ q, f: v }); }}
        filters={[['', 'الكل', rows.length], ['on', 'نشط', n('on')], ['off', 'موقوف', n('off')], ['out', 'نفد', n('out')]]} />
      <ul className="card divide-y overflow-hidden">
        {shown.map((r) => (
          <li key={r.id} data-product={r.id} className="p-3 sm:p-4">
            <div className="flex items-start gap-3">
              <Link href={`/admin/products/${r.id}`} aria-label={`تعديل ${r.name}`} tabIndex={-1} className={r.is_active ? '' : 'opacity-50 grayscale'}><Thumb src={r.image_url} name={r.name} /></Link>
              <div className="min-w-0 flex-1 space-y-1">
                <Link href={`/admin/products/${r.id}`} className="line-clamp-2 font-semibold leading-snug hover:text-accent">{r.name}</Link>
                <p className="truncate text-xs text-neutral-500">{[r.category, TYPE_LABELS[r.product_type], r.duration].filter(Boolean).join(' · ')}</p>
                {pricing === r.id
                  ? <PriceEditor value={r.price_halalas} onClose={() => setPricing('')} onSave={(v) => { setPricing(''); if (v !== r.price_halalas) edit(r.id, { price_halalas: v }, () => patchProduct(r.id, { price_halalas: v })); }} />
                  : (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <button type="button" onClick={() => setPricing(r.id)} aria-label={`تغيير سعر ${r.name}`} className="-ms-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-bold tabular-nums transition hover:bg-neutral-100 active:scale-95">
                        {formatSAR(r.price_halalas)}<Icon name="pencil-simple" className="h-3.5 w-3.5 text-neutral-400" />
                      </button>
                      {!!r.compare_at_halalas && r.compare_at_halalas > r.price_halalas && <s className="text-xs tabular-nums text-neutral-400">{formatSAR(r.compare_at_halalas)}</s>}
                      <Link href={`/admin/inventory/${r.id}`} className={`text-sm tabular-nums ${r.available ? 'text-neutral-500' : r.allow_backorder ? 'text-sky-800' : 'font-semibold text-red-600'}`}>
                        {r.available ? `متاح ${r.available}` : r.allow_backorder ? 'بالطلب' : 'نفد'}
                      </Link>
                    </div>)}
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <button type="button" role="switch" aria-checked={r.is_active} aria-label={`ظهور ${r.name} في المتجر`} className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold"
                onClick={(e) => { const on = !r.is_active; inkMotion(e.currentTarget.querySelector('.ink'), on); edit(r.id, { is_active: on }, () => patchProduct(r.id, { is_active: on })); }}>
                <InkTrack on={r.is_active} /><span className={r.is_active ? 'text-accent' : 'text-neutral-500'}>{r.is_active ? 'نشط' : 'موقوف'}</span>
              </button>
              <div className="flex gap-2">
                <Link href={`/admin/products/${r.id}`} className="btn-ghost">تعديل</Link>
                <button type="button" aria-label={`المزيد لـ ${r.name}`} aria-expanded={menu === r.id} onClick={() => setMenu(menu === r.id ? '' : r.id)} className="btn-ghost px-3"><Icon name={menu === r.id ? 'x' : 'dots-three'} /></button>
              </div>
            </div>
            {errors[r.id] && <p role="alert" className="mt-2 rounded-lg bg-red-50 p-2 text-sm text-red-700">{errors[r.id]}</p>}
            <div className="admin-menu" data-open={menu === r.id || undefined} inert={menu !== r.id}>
              <div><div className="flex flex-wrap items-center gap-2 pt-3">
                <Link href={`/admin/inventory/${r.id}`} className="btn-ghost"><Icon name="stack" className="h-4 w-4" />المخزون</Link>
                {r.is_active && <Link href={`/products/${r.slug}`} className="btn-ghost"><Icon name="arrow-up-right" className="h-4 w-4" />في المتجر</Link>}
                <DeleteButton url={`/api/admin/products/${r.id}`} confirmText={`حذف «${r.name}»؟ سيختفي من المتجر وتبقى سجلات طلباته.`} />
              </div></div>
            </div>
          </li>
        ))}
        {!shown.length && <li className="p-10 text-center text-neutral-500">لا نتائج.</li>}
      </ul>
    </div>
  );
}

function PriceEditor({ value, onSave, onClose }: { value: number; onSave: (v: number) => void; onClose: () => void }) {
  const [v, setV] = useState(toSar(value));
  const [bad, setBad] = useState(false);
  return (
    <form className="space-y-1" onSubmit={(e) => { e.preventDefault(); const h = toHalalas(v); if (!h || h > 10_000_000) return setBad(true); onSave(h); }}>
      <div className="flex items-center gap-2">
        <input autoFocus onFocus={(e) => e.target.select()} value={v} onChange={(e) => { setV(e.target.value); setBad(false); }} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}
          inputMode="decimal" dir="ltr" maxLength={10} aria-label="السعر الجديد بالريال" aria-invalid={bad} className="input w-24 min-w-0 px-3 py-2 text-center tabular-nums" />
        <button className="btn px-4 py-2 text-sm">حفظ</button>
        <button type="button" onClick={onClose} aria-label="إلغاء" className="btn-ghost px-3"><Icon name="x" className="h-5 w-5" /></button>
      </div>
      {bad && <p role="alert" className="text-xs text-red-600">اكتب سعرًا صحيحًا مثل 25 أو 25.50</p>}
    </form>
  );
}
