'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import ConfirmDialog from '@/components/ui/Dialog';
import Spinner from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';

// زر حذف عام: نافذة تأكيد متحركة بدل confirm()، ثم DELETE (الصلاحية يتحقق منها الخادم)، ثم إشعار
export function DeleteButton({ url, confirmText, label = 'حذف' }: { url: string; confirmText: string; label?: string }) {
  const router = useRouter(); const toast = useToast();
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    const r = await fetch(url, { method: 'DELETE' });
    setBusy(false);
    if (!r.ok) { toast.error((await r.json().catch(() => ({}))).error ?? 'تعذّر الحذف'); setOpen(false); return; }
    toast.success('تم الحذف'); setOpen(false); router.refresh();
  }
  return (
    <>
      <button type="button" className="text-sm text-red-400 transition hover:text-red-300 hover:underline" onClick={() => setOpen(true)} aria-label={label === '×' ? 'حذف' : undefined}>{label}</button>
      <ConfirmDialog open={open} danger busy={busy} title="تأكيد الحذف" message={confirmText} confirmLabel="حذف" onConfirm={run} onCancel={() => !busy && setOpen(false)} />
    </>
  );
}

export function InventoryAdd({ productId }: { productId: string }) {
  const router = useRouter(); const toast = useToast();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const items = String(new FormData(form).get('items')).split('\n').map((x) => x.trim()).filter(Boolean);
    if (!items.length) { setErr('أدخل عنصرًا واحدًا على الأقل'); return; }
    setBusy(true); setErr('');
    const r = await fetch('/api/admin/inventory', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productId, items }) });
    const d = await r.json().catch(() => ({})); setBusy(false);
    if (!r.ok) { setErr(d.error ?? 'تعذّرت الإضافة'); toast.error(d.error ?? 'تعذّرت الإضافة'); return; }
    toast.success(`تمت إضافة ${d.added} عنصر`); form.reset(); router.refresh();
  }
  return (
    <form onSubmit={submit} className="card space-y-3 p-4" aria-busy={busy}>
      <h2 className="font-bold">إضافة مخزون</h2>
      <textarea name="items" rows={6} dir="ltr" aria-label="عناصر المخزون" className="input font-mono text-sm" placeholder={'عنصر واحد في كل سطر (كود / حساب / مفتاح)\nحتى 500 سطر'} />
      {err && <p role="alert" className="anim-pop rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-sm text-red-300">{err}</p>}
      <button className="btn !py-2 text-sm" disabled={busy} data-loading={busy ? 'true' : 'false'}>{busy ? <><Spinner />جارٍ الإضافة…</> : 'إضافة'}</button>
    </form>
  );
}

export function CategoryAdd() {
  const router = useRouter(); const toast = useToast();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr('');
    const form = e.currentTarget; const f = new FormData(form);
    setBusy(true);
    const r = await fetch('/api/admin/categories', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: String(f.get('name')).trim(), slug: String(f.get('slug')).trim().toLowerCase() }) });
    setBusy(false);
    if (!r.ok) { const m = (await r.json().catch(() => ({}))).error ?? 'تعذّرت الإضافة'; setErr(m); toast.error(m); return; }
    toast.success('تمت إضافة التصنيف'); form.reset(); router.refresh();
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
      <input name="name" required maxLength={60} placeholder="اسم التصنيف" aria-label="اسم التصنيف" className="input w-48" />
      <input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={100} placeholder="slug-en" aria-label="المعرّف بالإنجليزية" dir="ltr" className="input w-48" />
      <button className="btn-ghost" disabled={busy}>{busy ? <><Spinner />…</> : 'إضافة تصنيف'}</button>
      {err && <span role="alert" className="text-sm text-red-400">{err}</span>}
    </form>
  );
}
