import Link from 'next/link';
import { Suspense } from 'react';
import { formatSAR } from '@/lib/format';
import { getStats, logAdminAccess, requireAdminPage } from '@/lib/admin-data';
import Reveal from '@/components/motion/Reveal';
import { StatsSkeleton, SkeletonRegion } from '@/components/ui/Skeletons';

export const dynamic = 'force-dynamic';

async function Stats({ meId }: { meId: string }) {
  let s: Awaited<ReturnType<typeof getStats>> | null = null;
  let err = '';
  try { await logAdminAccess(meId); s = await getStats(); }
  catch (e) { err = e instanceof Error ? e.message : 'unknown'; console.error('admin_dashboard', err.slice(0, 200)); }
  if (!s) return (
    <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
      <p className="font-semibold">تعذّر تحميل الإحصاءات.</p>
      <p className="mt-1">السبب (يظهر للمدير فقط):</p>
      <p dir="ltr" className="mt-1 break-words rounded bg-surface p-2 text-left font-mono text-xs">{err.slice(0, 300)}</p>
      <p className="mt-2">افتح <a href="/api/health" className="underline">/api/health</a> لفحص إعدادات النشر.</p>
    </div>);
  // القيم حقيقية من قاعدة البيانات كما هي. لا عدّادات متحركة ولا أرقام تُحسب بصريًا
  const cards: [string, string | number][] = [
    ['إجمالي المبيعات', formatSAR(s.sales_halalas)], ['الطلبات', s.orders_total], ['مدفوعة', s.orders_paid],
    ['طلبات جديدة (24 ساعة)', s.orders_new_24h], ['بانتظار الدفع', s.orders_pending], ['العملاء', s.customers],
  ];
  return (
    <div className="space-y-6">
      {s.fulfillment_failed > 0 && (
        <Link href="/admin/orders?pay=paid&ful=failed" className="anim-pop block rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-300">
          ⚠️ {s.fulfillment_failed} طلب مدفوع تعذّر تسليمه (نفاد مخزون غالبًا). أضف مخزونًا ثم تواصل مع العميل أو أعد له المبلغ.
        </Link>
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {cards.map(([t, v], n) => <Reveal key={t} index={n}><div className="card h-full p-4"><div className="text-sm text-ink-2">{t}</div><div className="mt-1 text-2xl font-bold">{v}</div></div></Reveal>)}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Reveal index={2}><section className="card h-full p-4"><h2 className="mb-2 font-bold">الأكثر مبيعًا</h2>
          {s.top_products.length === 0 ? <p className="text-sm text-ink-2">لا مبيعات بعد.</p> : (
            <ul className="divide-y text-sm">{s.top_products.map((p) => <li key={p.product_name} className="flex justify-between py-2"><span>{p.product_name}</span><span>{p.qty} • {formatSAR(p.revenue)}</span></li>)}</ul>)}
        </section></Reveal>
        <Reveal index={3}><section className="card h-full p-4"><h2 className="mb-2 font-bold">مخزون منخفض (≤ 5)</h2>
          {s.low_stock.length === 0 ? <p className="text-sm text-ink-2">لا شيء.</p> : (
            <ul className="divide-y text-sm">{s.low_stock.map((p) => <li key={p.id} className="flex justify-between py-2"><Link className="text-link hover:underline" href={`/admin/inventory/${p.id}`}>{p.name}</Link><span className={p.available === 0 ? 'font-bold text-red-400' : ''}>{p.available}</span></li>)}</ul>)}
        </section></Reveal>
      </div>
    </div>
  );
}

export default async function Dashboard() {
  const me = await requireAdminPage('/admin');   // الحماية أولًا (404 للعميل العادي، تحويل لتسجيل الدخول لغير المسجّل)
  return (
    <div className="space-y-4">
      <h1 className="anim-rise text-2xl font-bold">لوحة التحكم</h1>
      <Suspense fallback={<SkeletonRegion label="جارٍ تحميل الإحصاءات…"><StatsSkeleton /></SkeletonRegion>}><Stats meId={me.id} /></Suspense>
    </div>
  );
}
