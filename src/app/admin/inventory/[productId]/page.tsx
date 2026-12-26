import Icon from '@/components/Icon';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { UUID_RE } from '@/lib/format';
import { getInventoryForProduct, getWaitingByProduct, requireAdminPage } from '@/lib/admin-data';
import { SalesToggle, ThresholdEditor } from '@/components/inventory/SalesToggle';
import InventoryAddForm from '@/components/inventory/InventoryAddForm';
import InventoryItems from '@/components/inventory/InventoryItems';

export const dynamic = 'force-dynamic';
export default async function ProductInventory({ params }: { params: Promise<{ productId: string }> }) {
  const { productId } = await params;
  await requireAdminPage(`/admin/inventory/${productId}`, 'inventory');
  if (!UUID_RE.test(productId)) notFound();
  const [{ product: p, available, sold, soldTotal, sold30 }, waitingMap] = await Promise.all([getInventoryForProduct(productId), getWaitingByProduct()]);
  if (!p) notFound();
  const waiting = waitingMap.get(p.id);
  const n = available.length;
  const state = !p.is_active ? ['المنتج موقوف (مخفي من المتجر)', 'bg-neutral-100 text-neutral-500']
    : p.sales_paused ? ['البيع مغلق يدويًا: يظهر للعملاء «غير متوفر»', 'bg-neutral-100 text-neutral-600']
    : n === 0 && p.allow_backorder ? [`بالطلب: يُشترى ويُسلَّم يدويًا (${p.backorder_eta})`, 'bg-sky-50 text-sky-800']
    : n === 0 ? ['نفد المخزون: يظهر للعملاء «غير متوفر»', 'bg-red-50 text-red-700']
    : n <= p.low_stock_threshold ? ['مخزون منخفض', 'bg-amber-50 text-amber-900'] : ['متوفر للبيع', 'bg-green-50 text-green-700'];
  const lastAdded = available.length ? available[available.length - 1].date : null;

  return (
    <div className="space-y-4">
      <Link href="/admin/inventory" className="inline-flex items-center gap-1 text-sm text-accent"><Icon name="arrow-right" className="h-4 w-4" /> كل المخزون</Link>
      <div className="card flex flex-wrap items-center gap-4 p-4">
        {p.image_url ? <img src={p.image_url} alt="" className="h-16 w-16 rounded-xl object-cover" /> : <span className="grid h-16 w-16 place-items-center rounded-xl bg-brand/15 text-2xl font-bold text-accent">{p.name.slice(0, 1)}</span>}
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="text-xl font-bold">{p.name}</h1>
          <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs ${state[1]}`}>{state[0]}</span>
        </div>
        <div className="flex flex-col items-start gap-2">
          {p.is_active && <SalesToggle id={p.id} paused={p.sales_paused} />}
          <Link href={`/products/${p.slug}`} className="inline-flex items-center gap-1 text-xs text-neutral-500 hover:text-accent">عرض في المتجر <Icon name="arrow-up-right" className="h-3.5 w-3.5" /></Link>
        </div>
      </div>

      {waiting && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
          <p className="font-bold">⏳ {waiting.orders} طلب مدفوع ينتظر هذا المنتج ({waiting.units} وحدة)</p>
          <p className="mt-1 text-sm">أضف الأكواد في «إضافة مخزون» أدناه، وستُسلَّم للعملاء تلقائيًا بالأقدم أولًا مع إبلاغهم.</p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {([['المتاح', n], ['بِيع خلال 30 يومًا', sold30], ['إجمالي المباع', soldTotal],
          ['آخر إضافة', lastAdded ? new Date(lastAdded).toLocaleDateString('ar-SA-u-nu-latn') : '—']] as [string, string | number][])
          .map(([t, v]) => <div key={t} className="card p-3"><div className="text-xs text-neutral-500">{t}</div><div className="mt-1 text-xl font-bold tabular-nums">{v}</div></div>)}
      </div>

      <section className="card space-y-1 p-4">
        <h2 className="font-bold">تنبيه المخزون المنخفض</h2>
        <ThresholdEditor id={p.id} value={p.low_stock_threshold} />
        <p className="text-xs text-neutral-500">يظهر المنتج «منخفضًا» في اللوحة عند هذا الحد، ويصلك تنبيه تيليجرام عند الوصول له وعند النفاد (إن كانت التنبيهات مفعّلة).</p>
      </section>

      <InventoryAddForm productId={p.id} />
      <InventoryItems available={available} sold={sold} soldTotal={soldTotal} />
    </div>
  );
}
