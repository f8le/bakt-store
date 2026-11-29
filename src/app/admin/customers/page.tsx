import Link from 'next/link';
import { Suspense } from 'react';
import { formatSAR } from '@/lib/format';
import { PAGE_SIZE, listCustomersAdmin, requireAdminPage } from '@/lib/admin-data';
import { SkeletonRegion, TableSkeleton } from '@/components/ui/Skeletons';

export const dynamic = 'force-dynamic';

async function Results({ q, page }: { q: string; page: number }) {
  const rows = await listCustomersAdmin(q, page);
  const total = rows[0] ? Number(rows[0].total_count) : 0;
  const qs = (p: number) => `?${new URLSearchParams({ q, page: String(p) })}`;
  return (
    <>
      <div className="card anim-fade overflow-x-auto">
        <table className="table-hover w-full text-sm">
          <thead className="bg-surface-2 text-ink-2"><tr><th className="p-3 text-start">العميل</th><th className="text-start">الطلبات المدفوعة</th><th className="text-start">إجمالي الإنفاق</th><th className="text-start">الدور</th><th className="text-start">تسجيل</th></tr></thead>
          <tbody className="divide-y">
            {rows.map((c) => (
              <tr key={c.id}><td className="p-3"><div dir="ltr" className="text-start">{c.email}</div><div className="text-xs text-ink-2">{c.full_name}</div></td>
                <td>{Number(c.orders_count)}</td><td>{formatSAR(Number(c.total_spent))}</td><td>{c.role === 'admin' ? 'مدير' : 'عميل'}</td><td>{new Date(c.created_at).toLocaleDateString('ar-SA-u-nu-latn')}</td></tr>))}
            {rows.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-ink-2">لا نتائج.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between text-sm"><span className="text-ink-2">{total} عميل</span>
        <div className="flex gap-2">{page > 1 && <Link href={qs(page - 1)} className="btn-ghost">السابق</Link>}{page * PAGE_SIZE < total && <Link href={qs(page + 1)} className="btn-ghost">التالي</Link>}</div></div>
    </>
  );
}

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireAdminPage('/admin/customers');
  const sp = await searchParams;
  const q = (sp.q ?? '').trim().slice(0, 80);
  const page = Math.min(Math.max(parseInt(sp.page ?? '1', 10) || 1, 1), 1000);
  return (
    <div className="space-y-4">
      <h1 className="anim-rise text-2xl font-bold">العملاء</h1>
      <form className="anim-rise flex gap-2"><input name="q" defaultValue={q} placeholder="بريد أو اسم" aria-label="بحث في العملاء" maxLength={80} className="input" /><button className="btn">بحث</button></form>
      <Suspense key={`${q}|${page}`} fallback={<SkeletonRegion><TableSkeleton /></SkeletonRegion>}><Results q={q} page={page} /></Suspense>
    </div>
  );
}
