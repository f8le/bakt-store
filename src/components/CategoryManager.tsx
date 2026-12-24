'use client';
import Icon from '@/components/Icon';
import Link from 'next/link';
import { HoldButton, InkTrack, inkMotion } from './motion-controls';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { uploadImage } from '@/lib/image-upload';
import type { AdminCategory } from '@/lib/admin-data';

async function call(url: string, method: string, body?: unknown) {
  const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error === 'بيانات الطلب غير صالحة' ? 'تحقق من الاسم والمعرّف (حروف إنجليزية صغيرة وأرقام وشرطة فقط)' : d.error ?? 'تعذّر الحفظ');
  return d;
}
// معرّف إنجليزي مقترح من الاسم (الأسماء العربية تُترك للأدمن)
const toSlug = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** صورة القسم: مربع بالصورة أو بأول حرف */
function Thumb({ name, url, className = 'h-14 w-14' }: { name: string; url: string | null; className?: string }) {
  return url ? <img src={url} alt="" className={`${className} shrink-0 rounded-xl object-cover`} />
    : <span className={`${className} grid shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand/15 to-brand/35 text-xl font-bold text-accent`}>{name.slice(0, 1) || '؟'}</span>;
}

function Row({ c, i, n }: { c: AdminCategory; i: number; n: number }) {
  const router = useRouter();
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState(c.name), [slug, setSlug] = useState(c.slug), [img, setImg] = useState(c.image_url);
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const run = async (fn: () => Promise<unknown>) => { setBusy(true); setErr(''); try { await fn(); router.refresh(); return true; } catch (e) { setErr(e instanceof Error ? e.message : 'خطأ'); return false; } finally { setBusy(false); } };

  async function pick(f?: File) {
    if (!f) return;
    setBusy(true); setErr('');
    try { setImg(await uploadImage(f, 'categories', 800)); } catch (e) { setErr(e instanceof Error ? e.message : 'تعذّر الرفع'); }
    finally { setBusy(false); if (file.current) file.current.value = ''; }
  }

  return (
    <li className="card p-3">
      <div className="flex flex-wrap items-center gap-3">
        <Thumb name={name} url={img} />
        {edit ? (
          <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="input py-2" aria-label="الاسم" />
            <input value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} maxLength={100} dir="ltr" className="input py-2" aria-label="المعرّف" />
          </div>
        ) : (
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 font-semibold">{c.name}
              {!c.is_active && <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-xs font-normal text-neutral-500">مخفي</span>}</div>
            <div className="text-xs text-neutral-500"><bdi dir="ltr">/{c.slug}</bdi> · {c.active_products} منتج ظاهر{c.products !== c.active_products && ` من ${c.products}`}</div>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-1 text-sm">
          {edit ? <>
            <button type="button" disabled={busy} onClick={() => file.current?.click()} className="btn-ghost px-3 py-1.5">{img ? 'تغيير الصورة' : 'رفع صورة'}</button>
            {img && <button type="button" disabled={busy} onClick={() => setImg(null)} className="btn-ghost px-3 py-1.5 text-red-600">إزالة الصورة</button>}
            <input ref={file} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
            <button type="button" disabled={busy} onClick={async () => { if (await run(() => call(`/api/admin/categories/${c.id}`, 'PATCH', { name: name.trim(), slug: slug.trim(), image_url: img }))) setEdit(false); }} className="btn px-4 py-1.5 text-sm">حفظ</button>
            <button type="button" disabled={busy} onClick={() => { setEdit(false); setName(c.name); setSlug(c.slug); setImg(c.image_url); setErr(''); }} className="btn-ghost px-3 py-1.5">إلغاء</button>
          </> : <>
            <button type="button" disabled={busy || i === 0} onClick={() => run(() => call(`/api/admin/categories/${c.id}`, 'PATCH', { move: 'up' }))} aria-label="تقديم" className="btn-ghost px-2 py-1.5 disabled:opacity-30"><Icon name="arrow-up" className="h-4 w-4" /></button>
            <button type="button" disabled={busy || i === n - 1} onClick={() => run(() => call(`/api/admin/categories/${c.id}`, 'PATCH', { move: 'down' }))} aria-label="تأخير" className="btn-ghost px-2 py-1.5 disabled:opacity-30"><Icon name="arrow-down" className="h-4 w-4" /></button>
            <button type="button" role="switch" aria-checked={c.is_active} aria-label={`إظهار قسم ${c.name} في المتجر`} disabled={busy}
              onClick={(e) => { const ink = e.currentTarget.querySelector('.ink'); ink?.toggleAttribute('data-on', !c.is_active); inkMotion(ink, !c.is_active); run(() => call(`/api/admin/categories/${c.id}`, 'PATCH', { is_active: !c.is_active })); }}
              className="inline-flex items-center gap-2 px-1 text-sm disabled:opacity-60"><InkTrack on={c.is_active} /><span className="text-neutral-500">{c.is_active ? 'ظاهر' : 'مخفي'}</span></button>
            <button type="button" onClick={() => setEdit(true)} className="btn-ghost px-3 py-1.5">تعديل</button>
            <HoldButton disabled={busy} hint="منتجاته تبقى في المتجر بلا قسم" onConfirm={() => { run(() => call(`/api/admin/categories/${c.id}`, 'DELETE')); }} className="px-3 py-1.5">حذف</HoldButton>
          </>}
        </div>
      </div>
      {err && <p role="alert" className="mt-2 rounded-lg bg-red-50 p-2 text-sm text-red-700">{err}</p>}
    </li>
  );
}

function AddForm() {
  const router = useRouter();
  const [name, setName] = useState(''), [slug, setSlug] = useState(''), [slugTouched, setSlugTouched] = useState(false), [img, setImg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    try {
      await call('/api/admin/categories', 'POST', { name: name.trim(), slug: slug.trim(), image_url: img });
      setName(''); setSlug(''); setSlugTouched(false); setImg(null); setMsg({ ok: true, t: 'أُضيف القسم' }); router.refresh();
    } catch (err) { setMsg({ ok: false, t: err instanceof Error ? err.message : 'تعذّرت الإضافة' }); }
    finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="card space-y-3 p-4">
      <h2 className="font-bold">قسم جديد</h2>
      <div className="flex flex-wrap items-end gap-3">
        <button type="button" onClick={() => file.current?.click()} disabled={busy} aria-label="صورة القسم" className="rounded-xl ring-brand/40 hover:ring-2">
          {img ? <Thumb name={name} url={img} /> : <span className="grid h-14 w-14 place-items-center rounded-xl border-2 border-dashed border-neutral-300 text-xs text-neutral-500">صورة</span>}
        </button>
        <input ref={file} type="file" accept="image/*" hidden onChange={async (e) => {
          const f = e.target.files?.[0]; if (!f) return; setBusy(true);
          try { setImg(await uploadImage(f, 'categories', 800)); } catch (er) { setMsg({ ok: false, t: er instanceof Error ? er.message : 'تعذّر الرفع' }); } finally { setBusy(false); e.target.value = ''; }
        }} />
        <label className="min-w-40 flex-1 space-y-1 text-sm">الاسم
          <input value={name} required maxLength={60} className="input" placeholder="مثال: اشتراكات" onChange={(e) => { setName(e.target.value); if (!slugTouched) setSlug(toSlug(e.target.value)); }} /></label>
        <label className="min-w-40 flex-1 space-y-1 text-sm">المعرّف بالإنجليزية (يظهر في الرابط)
          <input value={slug} required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={100} dir="ltr" className="input" placeholder="subscriptions"
            onChange={(e) => { setSlug(e.target.value.toLowerCase()); setSlugTouched(true); }} /></label>
        <button className="btn" disabled={busy}>{busy ? '…' : 'إضافة'}</button>
      </div>
      {msg && <p role="status" className={`rounded-lg p-2 text-sm ${msg.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{msg.t}</p>}
    </form>
  );
}

export default function CategoryManager({ categories }: { categories: AdminCategory[] }) {
  return (
    <div className="space-y-4">
      <AddForm />
      {categories.length === 0 ? <p className="card p-8 text-center text-sm text-neutral-500">لا توجد أقسام بعد. أضف أول قسم ثم اختره عند إضافة المنتجات.</p> : (
        <ul className="space-y-2">{categories.map((c, i) => <Row key={`${c.id}-${c.sort_order}-${c.is_active}`} c={c} i={i} n={categories.length} />)}</ul>
      )}
      <p className="text-xs text-neutral-500">تُعرض الأقسام الظاهرة بهذا الترتيب في الرئيسية. لتعيين قسم لمنتج: <Link href="/admin/products" className="text-accent">المنتجات</Link> ← تعديل ← القسم.</p>
    </div>
  );
}
