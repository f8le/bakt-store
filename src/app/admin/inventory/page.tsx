import Link from 'next/link';
import { getInventoryV2, getWaitingByProduct, requireAdminPage } from '@/lib/admin-data';
import { stockStatus, type StockStatus as Status } from '@/lib/stock-status';
import { SalesToggle } from '@/components/inventory/SalesToggle';

export const dynamic = 'force-dynamic';

const BADGE: Record<Status, [string, string]> = {
  ok: ['متوفر', 'bg-green-50 text-green-700'], low: ['منخفض', 'bg-amber-50 text-amber-900'], out: ['نفد', 'bg-red-50 text-red-700'],
  paused: ['البيع مغلق', 'bg-neutral-100 text-neutral-600'], backorder: ['بالطلب', 'bg-sky-50 text-sky-800'], hidden: ['المنتج موقوف', 'bg-neutral-100 text-neutral-400'],
};
const ORDER: Status[] = ['out', 'backorder', 'low', 'ok', 'paused', 'hidden'];
const FILTERS: [string, string][] = [['', 'الكل'], ['low', 'منخفض'], ['out', 'نفد'], ['paused', 'مغلق']];
const ago = (d: string | null) => {
  if (!d) return '—';
  const days = Math.floor((Date.now() - new Date(d).getTime()) / 864e5);
  return days <= 0 ? 'اليوم' : days === 1 ? 'أمس' : days < 30 ? `قبل ${days} يومًا` : new Date(d).toLocaleDateString('ar-SA-u-nu-latn');
};

export default async function InventoryIndex({ searchParams }: { searchParams: Promise<{ q?: string; f?: string }> }) {
  await requireAdminPage('/admin/inventory');
  const sp = await searchParams;
  const q = (sp.q ?? '').trim().slice(0, 60), f = ['low', 'out', 'paused'].includes(sp.f ?? '') ? sp.f! : '';
  const [inv, waiting] = await Promise.all([getInventoryV2(), getWaitingByProduct()]);
  const all = inv.map((r) => ({ ...r, status: stockStatus(r), waiting: waiting.get(r.product_id)?.orders ?? 0 }));
  const count = (s: Status) => all.filter((r) => r.status === s).length;
  const rows = all.filter((r) => (!f || r.status === f) && (!q || r.name.toLowerCase().includes(q.toLowerCase())))
    // الأحوج أولًا: نفد، منخفض، ثم البقية
    .sort((a, b) => (b.waiting - a.waiting) || ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || a.available - b.available);
  const qs = (nf: string) => `?${new URLSearchParams({ ...(q ? { q } : {}), ...(nf ? { f: nf } : {}) })}`;
  const cards: [string, number, string, string][] = [
    ['وحدات متاحة', all.reduce((t, r) => t + (r.status === 'hidden' ? 0 : r.available), 0), '', ''],
    ['نفد', count('out'), 'out', count('out') ? 'text-red-600' : ''],
    ['منخفض', count('low'), 'low', count('low') ? 'text-amber-700' : ''],
    ['البيع مغلق', count('paused'), 'paused', ''],
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div><h1 className="text-2xl font-bold">المخزون</h1><p className="text-sm text-neutral-500">ما عليه طلبات تنتظر يظهر أولًا، ثم الأحوج للمخزون. افتح المنتج لإضافة مخزون أو تعديل حد التنبيه.</p></div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map(([t, v, key, color]) => {
          const body = <><div className="text-xs text-neutral-500">{t}</div><div className={`mt-1 text-2xl font-bold tabular-nums ${color}`}>{v}</div></>;
          return key ? <Link key={t} href={qs(key)} className={`card p-3 transition hover:border-brand/60 ${f === key ? 'border-brand' : ''}`}>{body}</Link> : <div key={t} className="card p-3">{body}</div>;
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5 text-sm">
          {FILTERS.map(([k, label]) => (
            <Link key={k} href={qs(k)} className={`rounded-full border px-3 py-1 ${f === k ? 'border-brand bg-brand font-semibold text-brand-ink' : 'border-neutral-200 bg-surface hover:border-brand/60'}`}>{label}</Link>
          ))}
        </div>
        <form className="flex gap-2">{f && <input type="hidden" name="f" value={f} />}
          <input name="q" defaultValue={q} placeholder="بحث باسم المنتج" maxLength={60} className="input w-52 py-1.5 text-sm" /><button className="btn-ghost px-3 py-1.5">بحث</button></form>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-xs text-neutral-500"><tr>
            <th className="p-3 text-start">المنتج</th><th className="p-3 text-start">الحالة</th><th className="p-3 text-start">المتاح</th>
            <th className="p-3 text-start">بيع 30 يومًا</th><th className="p-3 text-start">آخر إضافة</th><th className="p-3 text-start">البيع</th><th />
          </tr></thead>
          <tbody className="divide-y">
            {rows.map((r) => {
              const [label, cls] = BADGE[r.status];
              const pct = Math.min(100, Math.round((r.available / Math.max(r.low_stock_threshold * 3, 1)) * 100));
              return (
                <tr key={r.product_id} className="hover:bg-neutral-50">
                  <td className="p-3">
                    <Link href={`/admin/inventory/${r.product_id}`} className="flex items-center gap-2.5 font-medium hover:text-accent">
                      {r.image_url ? <img src={r.image_url} alt="" className="h-9 w-9 rounded-lg object-cover" /> : <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand/15 text-sm font-bold text-accent">{r.name.slice(0, 1)}</span>}
                      {r.name}
                    </Link>
                  </td>
                  <td className="p-3"><span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs ${cls}`}>{label}</span>
                    {r.waiting > 0 && <div className="mt-1 whitespace-nowrap text-xs font-semibold text-amber-700">⏳ {r.waiting} طلب ينتظر</div>}</td>
                  <td className="p-3">
                    <div className="font-bold tabular-nums">{r.available}<span className="ms-1 text-xs font-normal text-neutral-400">/ حد {r.low_stock_threshold}</span></div>
                    <div className="mt-1 h-1.5 w-20 overflow-hidden rounded-full bg-neutral-100" aria-hidden>
                      <div className={`h-full rounded-full ${r.status === 'out' ? 'bg-red-500' : r.status === 'low' ? 'bg-amber-400' : 'bg-[var(--color-chart)]'}`} style={{ width: `${pct}%` }} />
                    </div>
                  </td>
                  <td className="p-3 tabular-nums">{r.sold_30d}<span className="ms-1 text-xs text-neutral-400">(الكل {r.sold})</span></td>
                  <td className="whitespace-nowrap p-3 text-xs text-neutral-500">{ago(r.last_added_at)}</td>
                  <td className="p-3">{r.is_active && <SalesToggle id={r.product_id} paused={r.sales_paused} compact />}</td>
                  <td className="p-3"><Link href={`/admin/inventory/${r.product_id}`} className="btn-ghost whitespace-nowrap px-3 py-1.5">إدارة</Link></td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-neutral-500">{all.length ? 'لا نتائج.' : 'أضف منتجًا أولًا.'}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
