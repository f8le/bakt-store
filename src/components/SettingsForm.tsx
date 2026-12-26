'use client';
import { useRouter } from 'next/navigation';
import { flyPlane, PlaneIcon } from './motion-controls';
import { useState } from 'react';
import { SOCIALS, socialUrl } from '@/lib/store-content';

type S = { whatsapp: string | null; support_email: string | null; tagline: string | null; footer_description: string | null; freelance_doc: string | null; socials: Record<string, string> | null };

export default function SettingsForm({ initial, defaults }: { initial: S; defaults: { whatsapp: string; email: string; tagline: string } }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const btn = e.currentTarget.querySelector('button[type=submit], button:not([type])');
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? '').trim() || null;
    const socials = Object.fromEntries(SOCIALS.map((s) => [s.key, v(`social_${s.key}`)] as const).filter(([, x]) => x)) as Record<string, string>;
    const bad = SOCIALS.find((s) => socials[s.key] && !socialUrl(s.key, socials[s.key]));
    if (bad) { setBusy(false); return setMsg({ ok: false, t: `تحقق من حساب ${bad.label}: اكتب اسم الحساب أو رابطه` }); }
    const r = await fetch('/api/admin/settings', { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ whatsapp: v('whatsapp')?.replace(/^\+|^00/, '') ?? null, support_email: v('support_email'), tagline: v('tagline'), footer_description: v('footer_description'), freelance_doc: v('freelance_doc'), socials }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, t: d.error === 'بيانات الطلب غير صالحة' ? 'تحقق من الرقم (أرقام فقط بالصيغة الدولية مثل 9665…) والبريد وطول الوصف ورقم الوثيقة' : d.error ?? 'تعذّر الحفظ' });
    flyPlane(btn); setMsg({ ok: true, t: 'تم الحفظ. يظهر التغيير في الموقع فورًا.' }); router.refresh();
  }

  return (
    <form onSubmit={submit} className="card space-y-4 p-4">
      <h2 className="font-bold">بيانات المتجر والتواصل</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm">رقم واتساب (بالصيغة الدولية)
          <input name="whatsapp" defaultValue={initial.whatsapp ?? ''} inputMode="numeric" dir="ltr" maxLength={16} className="input" placeholder={defaults.whatsapp} />
          <span className="block text-xs text-neutral-500">أرقام فقط بدون + مثل 966557580122. يُستخدم في زر واتساب داخل «حسابي» وأسفل الموقع وصفحات التواصل.</span></label>
        <label className="space-y-1 text-sm">بريد الدعم
          <input name="support_email" type="email" defaultValue={initial.support_email ?? ''} dir="ltr" maxLength={120} className="input" placeholder={defaults.email} /></label>
        <label className="space-y-1 text-sm sm:col-span-2">الشعار النصي (يظهر في البانر الافتراضي)
          <input name="tagline" defaultValue={initial.tagline ?? ''} maxLength={160} className="input" placeholder={defaults.tagline} /></label>
        <label className="space-y-1 text-sm sm:col-span-2">وصف المتجر أسفل الموقع (مع الشعار)
          <textarea name="footer_description" defaultValue={initial.footer_description ?? ''} maxLength={500} rows={4} className="input" placeholder={initial.tagline || defaults.tagline} />
          <span className="block text-xs text-neutral-500">يظهر آخر كل صفحة تحت شعار القطة. تقدر تكتبه على أكثر من سطر، حتى 500 حرف.</span></label>
        {SOCIALS.map((s) => (
          <label key={s.key} className="space-y-1 text-sm">حساب {s.label}
            <input name={`social_${s.key}`} defaultValue={initial.socials?.[s.key] ?? ''} dir="ltr" maxLength={300} autoCapitalize="none" autoCorrect="off" className="input" placeholder="@username" /></label>
        ))}
        <label className="space-y-1 text-sm">رقم وثيقة العمل الحر
          <input name="freelance_doc" defaultValue={initial.freelance_doc ?? ''} dir="ltr" maxLength={30} pattern="[A-Za-z0-9\-]{4,30}" title="أحرف إنجليزية وأرقام وشرطة فقط" className="input" placeholder="FL-000000000" /></label>
      </div>
      <p className="text-xs text-neutral-500">الحقل الفارغ يعود للقيمة الافتراضية. حسابات التواصل ورقم الوثيقة الفارغة لا تظهر في الموقع.</p>
      {msg && <p role="status" className={`rounded-lg p-2 text-sm ${msg.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{msg.t}</p>}
      <button className="btn" disabled={busy}><PlaneIcon />{busy ? '…' : 'حفظ'}</button>
    </form>
  );
}

export function TestButton({ url, label, ok: okText }: { url: string; label: string; ok: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  return (
    <div className="space-y-2">
      <button type="button" disabled={busy} className="btn-ghost" onClick={async (e) => {
        const btn = e.currentTarget;
        setBusy(true); setMsg(null);
        const r = await fetch(url, { method: 'POST' });
        const d = await r.json().catch(() => ({}));
        setBusy(false);
        if (r.ok) flyPlane(btn);
        setMsg(r.ok ? { ok: true, t: okText + (d.to ? ` (${d.to})` : '') } : { ok: false, t: d.error ?? 'تعذّر الإرسال' });
      }}><PlaneIcon />{busy ? '…' : label}</button>
      {msg && <p role="status" className={`rounded-lg p-2 text-sm ${msg.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{msg.t}</p>}
    </div>
  );
}

export function TelegramTest() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  return (
    <div className="space-y-2">
      <button type="button" disabled={busy} className="btn-ghost" onClick={async (e) => {
        const btn = e.currentTarget;
        setBusy(true); setMsg(null);
        const r = await fetch('/api/admin/settings/telegram', { method: 'POST' });
        const d = await r.json().catch(() => ({}));
        setBusy(false);
        if (r.ok) flyPlane(btn);
        setMsg(r.ok ? { ok: true, t: 'أُرسلت رسالة تجريبية. تحقق من تيليجرام.' } : { ok: false, t: d.error ?? 'تعذّر الإرسال' });
      }}><PlaneIcon />{busy ? '…' : 'إرسال رسالة تجريبية'}</button>
      {msg && <p role="status" className={`rounded-lg p-2 text-sm ${msg.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{msg.t}</p>}
    </div>
  );
}
