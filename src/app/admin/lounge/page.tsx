import { getLoungeAdmin, requireAdminPage, type LoungeWinner } from '@/lib/admin-data';
import { PRIZES, weekStart, xpText } from '@/lib/lounge';
import LoungeButton from '@/components/lounge/AdminLounge';

export const dynamic = 'force-dynamic';
export default async function LoungeAdmin() {
  await requireAdminPage('/admin/lounge');
  const lastWeek = weekStart(Date.now(), 1), thisWeek = weekStart();
  const { last, now, banned } = await getLoungeAdmin(lastWeek, thisWeek);
  const awarded = last.some((w) => w.code);
  const day = (d: string, add = 0) => new Date(Date.parse(d) + add * 864e5).toLocaleDateString('ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl font-bold">الاستراحة</h1>
        <p className="text-sm leading-6 text-neutral-500">لحذف رسالة أو حظر كاتبها: افتح الاستراحة من المتجر واضغط الوجه جنب الرسالة.</p></div>
      <section className="card space-y-4 p-4 sm:p-5">
        <div><h2 className="font-bold">فائزو الأسبوع الماضي</h2><p className="text-sm text-neutral-500">{day(lastWeek)} إلى {day(lastWeek, 6)}</p></div>
        <Winners rows={last} empty="ما شارك أحد من المسجلين الأسبوع الماضي." />
        {last.length > 0 && (awarded ? <p className="text-sm text-green-700">انصرفت الجوائز. كل فائز يشوف كوده في تبويب الصدارة.</p>
          : <><p className="text-sm leading-6 text-neutral-500">كل كوبون باسم الفائز فقط، يُستخدم مرة وحدة وينتهي بعد 7 أيام. إذا شكّيت في أحد، احظره من الشات قبل الصرف ويطلع اللي بعده.</p>
            <LoungeButton body={{ action: 'award', week: lastWeek }} label="اصرف الجوائز" done="انصرفت الجوائز" /></>)}
      </section>
      <section className="card space-y-4 p-4 sm:p-5">
        <div><h2 className="font-bold">المتصدرون هذا الأسبوع</h2><p className="text-sm text-neutral-500">ينتهي {day(thisWeek, 6)} الساعة 12 بالليل</p></div>
        <Winners rows={now} empty="ما فيه نقاط بعد." />
      </section>
      {banned.length > 0 && <section className="card space-y-3 p-4 sm:p-5"><h2 className="font-bold">المحظورون</h2>
        <ul className="divide-y divide-neutral-200">{banned.map((b) => <li key={b.id} className="flex items-center justify-between gap-3 py-2 text-sm"><span><bdi className="font-semibold">{b.name}</bdi> <span className="text-neutral-500">{b.user_id ? 'مسجّل' : 'زائر'}</span></span><LoungeButton body={{ action: 'unban', player: b.id }} label="فك الحظر" className="btn-ghost" /></li>)}</ul></section>}
    </div>
  );
}
const Winners = ({ rows, empty }: { rows: LoungeWinner[]; empty: string }) => rows.length === 0 ? <p className="text-sm text-neutral-500">{empty}</p> : (
  <ol className="divide-y divide-neutral-200">
    {rows.map((w) => (
      <li key={w.rank} className="flex items-center gap-3 py-3 text-sm">
        <b className="w-5 text-center text-lg text-accent">{w.rank}</b>
        <div className="min-w-0 flex-1"><bdi className="block truncate pb-0.5 font-semibold">{w.name}{w.full_name ? ` (${w.full_name})` : ''}</bdi><span className="block truncate text-xs text-neutral-500"><bdi dir="ltr">{w.email}</bdi></span></div>
        <div className="shrink-0 text-end"><div className="font-bold tabular-nums">{xpText(Number(w.xp))}</div><div className="text-xs text-neutral-500">{w.code ? <span dir="ltr" className="font-mono">{w.code}</span> : `خصم ${PRIZES[w.rank - 1]}%`}</div></div>
      </li>
    ))}
  </ol>
);
