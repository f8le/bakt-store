'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Perm } from '@/lib/staff';
import { HoldButton } from '../motion-controls';
import { PermSwitches } from './AddStaff';
import CopyLink from './CopyLink';

type Props = { id: string; permissions: Perm[]; active: boolean; refCode: string; couponId: string | null; coupons: { id: string; code: string }[]; site: string };

/** صلاحيات الموظف ورابطه وكوبونه. كل تغيير يُحفظ مباشرة ويعود إن فشل */
export default function StaffEditor({ id, permissions, active, refCode, couponId, coupons, site }: Props) {
  const router = useRouter();
  const [perms, setPerms] = useState(permissions);
  const [code, setCode] = useState(refCode);
  const [saved, setSaved] = useState(refCode);
  const [coupon, setCoupon] = useState(couponId ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);

  async function patch(body: Record<string, unknown>, ok: string) {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/admin/staff/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      setMsg(r.ok ? { ok: true, t: ok } : { ok: false, t: d.error ?? 'ما انحفظ التغيير' });
      if (r.ok) router.refresh();
      return r.ok;
    } catch { setMsg({ ok: false, t: 'ما انحفظ التغيير، تحقق من اتصالك' }); return false; }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      {active && <>
        <section className="card p-4"><PermSwitches perms={perms} disabled={busy} onChange={async (p) => { const old = perms; setPerms(p); if (!(await patch({ permissions: p }, 'انحفظت الصلاحيات'))) setPerms(old); }} />
          <p className="mt-4 border-t border-neutral-200 pt-3 text-xs text-neutral-500">الاسترداد والمبيعات والإعدادات والموظفون والسجل لك أنت فقط.</p></section>
        <section className="card space-y-4 p-4">
          <h2 className="font-bold">رابطه وكوبونه</h2>
          <CopyLink url={`${site}/?ref=${saved}`} />
          <form className="flex items-end gap-2" onSubmit={async (e) => { e.preventDefault(); const c = code.trim().toLowerCase(); if (await patch({ ref_code: c }, 'تغيّر الرابط. الرابط القديم ما عاد يُحسب')) { setSaved(c); setCode(c); } }}>
            <label className="min-w-0 flex-1 text-sm">اسم الرابط
              <input value={code} onChange={(e) => setCode(e.target.value)} required pattern="[A-Za-z0-9_\-]{3,20}" maxLength={20} dir="ltr" className="input mt-1.5" title="حروف إنجليزية وأرقام، من 3 إلى 20" /></label>
            <button className="btn-ghost shrink-0 py-3" disabled={busy || code.trim().toLowerCase() === saved}>حفظ</button>
          </form>
          <label className="block text-sm">كوبون الموظف
            <select value={coupon} disabled={busy} className="input mt-1.5" onChange={async (e) => { const v = e.target.value, old = coupon; setCoupon(v); if (!(await patch({ coupon_id: v || null }, v ? 'انربط الكوبون' : 'انفك الكوبون'))) setCoupon(old); }}>
              <option value="">بدون كوبون</option>{coupons.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
            </select>
            <span className="mt-1.5 block text-xs text-neutral-500">أنشئ الكوبون من صفحة الكوبونات ثم اختره هنا. إذا اجتمع الرابط والكوبون يُحسب الطلب لصاحب الكوبون.</span></label>
        </section>
      </>}
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`rounded-lg p-3 text-sm ${msg.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{msg.t}</p>}
      <section className="card space-y-2 p-4">
        {active ? <HoldButton disabled={busy} hint="يفقد دخول الإدارة فورًا" onConfirm={async () => { await patch({ is_active: false }, 'توقف الموظف'); }}>إيقاف الموظف</HoldButton>
          : <HoldButton tone="brand" disabled={busy} hint="يرجع بنفس صلاحياته" onConfirm={async () => { await patch({ is_active: true }, 'رجع الموظف'); }}>إرجاع الموظف</HoldButton>}
        <p className="text-xs text-neutral-500">{active ? 'يبقى حسابه كعميل، ويبقى سجله ومبيعاته عندك.' : 'الموظف موقوف: ما يدخل الإدارة ورابطه ما يُحسب.'}</p>
      </section>
    </div>
  );
}
