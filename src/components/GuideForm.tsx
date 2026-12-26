'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { GUIDE_MAX_STEPS, GUIDE_TITLE, guideReady, type Guide } from '@/lib/store-content';
import Icon from './Icon';
import { flyPlane, PlaneIcon } from './motion-controls';

type Row = { key: number; title: string; body: string };

/** كتابة شرح التفعيل: خطوات تُضاف وتُحذف وتُرتّب، والمنتجات التي يظهر رابط الشرح فيها */
export default function GuideForm({ initial, products }: { initial: Guide; products: { id: string; name: string }[] }) {
  const router = useRouter();
  const next = useRef(initial.steps.length || 1);
  const [title, setTitle] = useState(initial.title);
  const [intro, setIntro] = useState(initial.intro);
  const [note, setNote] = useState(initial.note);
  const [steps, setSteps] = useState<Row[]>(initial.steps.length ? initial.steps.map((s, key) => ({ key, ...s })) : [{ key: 0, title: '', body: '' }]);
  const [ids, setIds] = useState(initial.product_ids.filter((id) => products.some((p) => p.id === id)));
  const [live, setLive] = useState(guideReady(initial));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);

  const edit = (key: number, patch: Partial<Row>) => setSteps((l) => l.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  const move = (i: number, d: 1 | -1) => setSteps((l) => { const c = [...l]; [c[i], c[i + d]] = [c[i + d], c[i]]; return c; });

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const btn = e.currentTarget.querySelector('button.btn');
    const filled = steps.map(({ title, body }) => ({ title: title.trim(), body: body.trim() })).filter((s) => s.title || s.body);
    try {
      const r = await fetch('/api/admin/settings', { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guide: { title: title.trim() || GUIDE_TITLE, intro, steps: filled, note, product_ids: ids } }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return setMsg({ ok: false, t: d.error ?? 'تعذّر الحفظ' });
      flyPlane(btn); setLive(filled.length > 0);
      setMsg({ ok: true, t: filled.length ? 'تم الحفظ. الشرح ظاهر للعملاء الآن.' : 'تم الحفظ. الصفحة مخفية حتى تكتب خطوة واحدة على الأقل.' });
      router.refresh();
    } catch { setMsg({ ok: false, t: 'تحقق من اتصالك بالإنترنت وحاول مجددًا' }); } finally { setBusy(false); }
  }

  const tool = 'grid h-10 w-10 place-items-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-30';
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
        <span>{live ? 'الصفحة ظاهرة للعملاء.' : 'الصفحة مخفية حتى تكتب خطوة واحدة وتحفظ.'}</span>
        {live && <Link href="/activation" target="_blank" className="font-semibold text-accent hover:underline">عرض الصفحة</Link>}
      </div>
      <section className="card space-y-3 p-4">
        <label className="block space-y-1 text-sm">عنوان الصفحة
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder={GUIDE_TITLE} className="input" /></label>
        <label className="block space-y-1 text-sm">مقدمة (اختياري)
          <textarea value={intro} onChange={(e) => setIntro(e.target.value)} maxLength={1000} rows={3} className="input" /></label>
      </section>
      <section className="space-y-3">
        <h2 className="font-bold">الخطوات</h2>
        <p className="text-xs text-neutral-500">تُرقَّم تلقائيًا. أي رابط يبدأ بـ https يصير قابلًا للضغط.</p>
        {steps.map((s, i) => (
          <fieldset key={s.key} className="card space-y-3 p-4">
            <legend className="sr-only">الخطوة {i + 1}</legend>
            <div className="flex items-center gap-1">
              <span className="me-auto font-semibold">الخطوة {i + 1}</span>
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`رفع الخطوة ${i + 1}`} className={tool}><Icon name="arrow-up" /></button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === steps.length - 1} aria-label={`تنزيل الخطوة ${i + 1}`} className={tool}><Icon name="arrow-down" /></button>
              <button type="button" onClick={() => setSteps((l) => l.filter((x) => x.key !== s.key))} disabled={steps.length === 1} aria-label={`حذف الخطوة ${i + 1}`} className={`${tool} hover:text-red-600`}><Icon name="x" /></button>
            </div>
            <input value={s.title} onChange={(e) => edit(s.key, { title: e.target.value })} maxLength={120} aria-label={`عنوان الخطوة ${i + 1}`} placeholder="عنوان الخطوة" className="input" />
            <textarea value={s.body} onChange={(e) => edit(s.key, { body: e.target.value })} maxLength={1500} rows={4} aria-label={`شرح الخطوة ${i + 1}`} placeholder="شرح الخطوة" className="input" />
          </fieldset>
        ))}
        <button type="button" disabled={steps.length >= GUIDE_MAX_STEPS} onClick={() => setSteps((l) => [...l, { key: next.current++, title: '', body: '' }])} className="btn-ghost w-full py-3">إضافة خطوة</button>
      </section>
      <section className="card space-y-3 p-4">
        <label className="block space-y-1 text-sm">ملاحظة أخيرة (اختياري)
          <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={3} className="input" /></label>
      </section>
      <fieldset className="card space-y-2 p-4">
        <legend className="sr-only">منتجات الشرح</legend>
        <p className="font-bold">يظهر رابط الشرح في هذه المنتجات</p>
        {products.length === 0 && <p className="text-sm text-neutral-500">لا توجد منتجات.</p>}
        {products.map((p) => (
          <label key={p.id} className="flex items-center gap-3 py-1.5 text-sm">
            <input type="checkbox" checked={ids.includes(p.id)} onChange={(e) => setIds((l) => (e.target.checked ? [...l, p.id] : l.filter((x) => x !== p.id)))} className="h-5 w-5 accent-[var(--color-brand)]" />{p.name}
          </label>
        ))}
      </fieldset>
      {msg && <p role="status" className={`rounded-lg p-2 text-sm ${msg.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{msg.t}</p>}
      <button className="btn" disabled={busy}><PlaneIcon />{busy ? '…' : 'حفظ'}</button>
    </form>
  );
}
