'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PERM_INFO, PERMS, type Perm } from '@/lib/staff';
import Icon from '../Icon';
import { Switch } from '../motion-controls';

export default function AddStaff({ open: initial }: { open: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(initial);
  const [perms, setPerms] = useState<Perm[]>(['orders']);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get('email'));
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/admin/staff', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, permissions: perms }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return setErr(d.error ?? 'تعذّرت الإضافة');
      router.push(`/admin/staff/${d.id}`);
    } catch { setErr('تحقق من اتصالك'); } finally { setBusy(false); }
  }

  if (!open) return <button type="button" className="btn" onClick={() => setOpen(true)}><Icon name="plus" className="h-4 w-4" />إضافة موظف</button>;
  return (
    <form onSubmit={submit} className="card w-full space-y-4 p-4">
      <div className="flex items-center justify-between"><h2 className="font-bold">موظف جديد</h2>
        <button type="button" onClick={() => setOpen(false)} aria-label="إغلاق" className="grid h-9 w-9 place-items-center rounded-lg text-neutral-500 hover:bg-neutral-100"><Icon name="x" /></button></div>
      <label className="block text-sm">بريد الموظف
        <input name="email" type="email" required maxLength={255} dir="ltr" autoComplete="off" className="input mt-1.5" placeholder="name@example.com" />
        <span className="mt-1.5 block text-xs text-neutral-500">لازم يكون مسجّل في المتجر بهذا البريد. خلّه يسوي حساب عادي أول.</span></label>
      <PermSwitches perms={perms} onChange={setPerms} />
      {err && <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</p>}
      <button className="btn w-full" disabled={busy}>{busy ? 'جارٍ الإضافة…' : 'إضافة الموظف'}</button>
    </form>
  );
}

export function PermSwitches({ perms, onChange, disabled }: { perms: Perm[]; onChange: (p: Perm[]) => void; disabled?: boolean }) {
  return (
    // div وليس fieldset/legend: سفاري يضع legend خارج البطاقة عندما يكون fieldset شبكة
    <div role="group" aria-labelledby="perms-title">
      <h3 id="perms-title" className="mb-3 text-sm font-semibold">وش يقدر يدخل عليه؟</h3>
      <div className="grid gap-3 sm:grid-cols-2">
      {PERMS.map((p) => <Switch key={p} label={PERM_INFO[p].label} hint={PERM_INFO[p].hint} checked={perms.includes(p)} disabled={disabled}
        onChange={(v) => onChange(PERMS.filter((x) => (x === p ? v : perms.includes(x))))} />)}
      </div>
    </div>
  );
}
