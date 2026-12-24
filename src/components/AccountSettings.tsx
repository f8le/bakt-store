'use client';
import { useState } from 'react';
import { flyPlane, PasswordField, PlaneIcon } from './motion-controls';
import { shake } from './motion';
import { browserClient } from '@/lib/supabase/browser';

export default function AccountSettings({ userId, fullName, phone }: { userId: string; fullName: string; phone: string }) {
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const sb = browserClient();

  async function saveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const btn = e.currentTarget.querySelector('button');
    const f = new FormData(e.currentTarget);
    const { error } = await sb.from('profiles').update({ full_name: String(f.get('name')).trim().slice(0, 100), phone: String(f.get('phone')).trim().slice(0, 20) }).eq('id', userId);
    if (!error) flyPlane(btn);
    setMsg(error ? { ok: false, t: 'تعذّر حفظ البيانات' } : { ok: true, t: 'تم حفظ بياناتك' });
  }
  async function changePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget; // يُلتقط قبل await (currentTarget يصبح null بعده)
    const f = new FormData(form); const pw = String(f.get('pw'));
    if (pw.length < 8) return shake(form.querySelector('[name=pw]')?.closest('.input')), setMsg({ ok: false, t: 'كلمة المرور يجب ألا تقل عن 8 أحرف' });
    const { error } = await sb.auth.updateUser({ password: pw });
    setMsg(error ? { ok: false, t: 'تعذّر تغيير كلمة المرور، سجّل الدخول من جديد وحاول مجددًا' } : { ok: true, t: 'تم تغيير كلمة المرور' });
    if (!error) form.reset();
  }
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <form onSubmit={saveProfile} className="card space-y-3 p-4">
        <h2 className="font-bold">بياناتي</h2>
        <input name="name" defaultValue={fullName} maxLength={100} placeholder="الاسم" className="input" />
        <input name="phone" defaultValue={phone} maxLength={20} placeholder="رقم الجوال (اختياري)" className="input" dir="ltr" inputMode="tel" />
        <button className="btn w-full"><PlaneIcon />حفظ</button>
      </form>
      <form onSubmit={changePassword} className="card space-y-3 p-4">
        <h2 className="font-bold">تغيير كلمة المرور</h2>
        <PasswordField name="pw" minLength={8} required placeholder="كلمة المرور الجديدة" meter />
        <button className="btn w-full">تغيير</button>
      </form>
      {msg && <p role="status" className={`md:col-span-2 rounded-lg p-3 text-sm ${msg.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{msg.t}</p>}
    </div>
  );
}
