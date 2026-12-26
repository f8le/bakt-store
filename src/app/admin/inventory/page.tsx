import { getInventoryV2, getWaitingByProduct, requireAdminPage } from '@/lib/admin-data';
import { stockStatus, type StockStatus as Status } from '@/lib/stock-status';
import InventoryList from '@/components/inventory/InventoryList';

export const dynamic = 'force-dynamic';

const ORDER: Status[] = ['out', 'backorder', 'low', 'ok', 'paused', 'hidden'];
const ago = (d: string | null) => {
  if (!d) return '—';
  const days = Math.floor((Date.now() - new Date(d).getTime()) / 864e5);
  return days <= 0 ? 'اليوم' : days === 1 ? 'أمس' : days < 30 ? `قبل ${days} يومًا` : new Date(d).toLocaleDateString('ar-SA-u-nu-latn');
};

export default async function InventoryIndex({ searchParams }: { searchParams: Promise<{ q?: string; f?: string }> }) {
  await requireAdminPage('/admin/inventory', 'inventory');
  const [inv, waiting, sp] = await Promise.all([getInventoryV2(), getWaitingByProduct(), searchParams]);
  const items = inv.map(({ product_id, last_added_at, ...r }) => ({ ...r, id: product_id, last_added: ago(last_added_at), waiting: waiting.get(product_id)?.orders ?? 0 }))
    // ما عليه طلبات تنتظر أولًا، ثم الأحوج: نفد، منخفض، ثم البقية
    .sort((a, b) => (b.waiting - a.waiting) || ORDER.indexOf(stockStatus(a)) - ORDER.indexOf(stockStatus(b)) || a.available - b.available);
  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl font-bold">المخزون</h1><p className="text-sm text-neutral-500">الأحوج للمخزون يظهر أولًا. اضغط «إضافة» والصق الأكواد مباشرة.</p></div>
      <InventoryList items={items} q={String(sp.q ?? '').slice(0, 60)} f={String(sp.f ?? '')} />
    </div>
  );
}
