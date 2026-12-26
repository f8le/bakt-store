import { listStaff, requireAdminPage } from '@/lib/admin-data';
import { isOnline } from '@/lib/staff';
import AddStaff from '@/components/staff/AddStaff';
import StaffList from '@/components/staff/StaffList';
import { RangeTabs, rangeOf } from '@/components/staff/RangeTabs';

export const dynamic = 'force-dynamic';
export default async function StaffPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireAdminPage('/admin/staff');
  const days = rangeOf((await searchParams).days);
  const rows = await listStaff(days);
  const now = Date.now(), online = rows.filter((s) => s.is_active && isOnline(s.last_seen_at, now)).length;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold">الموظفون</h1>{rows.length > 0 && <p className="text-sm text-neutral-500">{online ? `${online} متصل الآن` : 'ما فيه أحد متصل الآن'}</p>}</div>
        <AddStaff open={rows.length === 0} />
      </div>
      {rows.length > 0 && <><RangeTabs base="/admin/staff" days={days} /><StaffList rows={rows} now={now} days={days} /></>}
      <p className="text-xs text-neutral-500">الوقت يُحسب وهو يستخدم الموقع فعلًا. الصفحة المفتوحة بدون استخدام ما تنحسب.</p>
    </div>
  );
}
