import { Suspense } from 'react';
import { listAudit, requireAdminPage } from '@/lib/admin-data';
import { SkeletonRegion, TableSkeleton } from '@/components/ui/Skeletons';

export const dynamic = 'force-dynamic';

async function Content() {
  const logs = await listAudit();
  return (
    <div className="card anim-fade overflow-x-auto">
      <table className="table-hover w-full text-sm" dir="ltr">
        <thead className="bg-surface-2 text-ink-2"><tr><th className="p-3 text-left">Time</th><th className="text-left">Action</th><th className="text-left">Entity</th><th className="text-left">Details</th></tr></thead>
        <tbody className="divide-y">
          {logs.map((l) => (
            <tr key={l.id}><td className="whitespace-nowrap p-3">{new Date(l.created_at).toLocaleString('en-GB')}</td><td className="font-medium">{l.action}</td>
              <td>{l.entity} {String(l.entity_id ?? '').slice(0, 8)}</td><td className="text-xs text-ink-2">{JSON.stringify(l.meta)}</td></tr>))}
          {logs.length === 0 && <tr><td colSpan={4} className="p-8 text-center text-ink-2">لا أحداث.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export default async function AuditPage() {
  await requireAdminPage('/admin/audit');
  return (
    <div className="space-y-4">
      <h1 className="anim-rise text-2xl font-bold">سجل الأحداث الأمنية</h1>
      <Suspense fallback={<SkeletonRegion><TableSkeleton /></SkeletonRegion>}><Content /></Suspense>
    </div>
  );
}
