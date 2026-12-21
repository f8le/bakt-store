'use client';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { uploadImage } from '@/lib/image-upload';
import type { Slide } from '@/lib/admin-data';

type Draft = Omit<Slide, 'id' | 'sort_order'> & { id?: string };
type Cat = { id: string; name: string };
const emptyFor = (placement: Slide['placement']): Draft => ({ title: '', subtitle: '', badge: '', image_url: null, button_text: placement === 'hero' ? 'تصفّح المنتجات' : '',
  button_link: '/products', is_active: true, placement, after_category_id: null, text_align: 'center', show_text: true });

async function call(url: string, method: string, body?: unknown) {
  const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error ?? 'تعذّر الحفظ');
  return d;
}

/** نموذج شريحة واحدة: معاينة حيّة + رفع صورة + نصوص + زر */
function SlideForm({ initial, index, total, onDone, cats }: { initial: Draft; index?: number; total?: number; onDone?: () => void; cats: Cat[] }) {
  const router = useRouter();
  const [d, setD] = useState<Draft>(initial);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const isNew = !d.id;
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  async function pick(f?: File) {
    if (!f) return;
    setUploading(true); setMsg(null);
    try { set('image_url', await uploadImage(f, 'banners', 2000)); }
    catch (e) { setMsg({ ok: false, t: e instanceof Error ? e.message : 'تعذّر الرفع' }); }
    finally { setUploading(false); if (file.current) file.current.value = ''; }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    const body = { title: d.title, subtitle: d.subtitle || null, badge: d.badge || null, image_url: d.image_url || null,
      button_text: d.button_text || null, button_link: d.button_link || null, is_active: d.is_active,
      placement: d.placement, after_category_id: d.placement === 'section' ? d.after_category_id : null, text_align: d.text_align, show_text: d.show_text };
    try {
      if (isNew) { await call('/api/admin/banners', 'POST', body); setD(emptyFor(d.placement)); onDone?.(); }
      else await call(`/api/admin/banners/${d.id}`, 'PATCH', body);
      setMsg({ ok: true, t: isNew ? 'أُضيفت الشريحة' : 'تم الحفظ' }); router.refresh();
    } catch (err) { setMsg({ ok: false, t: err instanceof Error ? err.message : 'تعذّر الحفظ' }); }
    finally { setBusy(false); }
  }
  async function act(method: string, body?: unknown, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    setBusy(true);
    try { await call(`/api/admin/banners/${d.id}`, method, body); router.refresh(); }
    catch (err) { setMsg({ ok: false, t: err instanceof Error ? err.message : 'تعذّر التنفيذ' }); }
    finally { setBusy(false); }
  }

  return (
    <form onSubmit={save} className="card space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">{isNew ? 'شريحة جديدة' : `الشريحة ${(index ?? 0) + 1}`}{!isNew && !d.is_active && <span className="ms-2 rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-neutral-500">مخفية</span>}</h2>
        {!isNew && (
          <div className="flex items-center gap-1 text-sm">
            <button type="button" disabled={busy || index === 0} onClick={() => act('PATCH', { move: 'up' })} className="btn-ghost px-2 py-1 disabled:opacity-30" aria-label="تقديم">↑</button>
            <button type="button" disabled={busy || index === (total ?? 1) - 1} onClick={() => act('PATCH', { move: 'down' })} className="btn-ghost px-2 py-1 disabled:opacity-30" aria-label="تأخير">↓</button>
            <button type="button" disabled={busy} onClick={() => act('DELETE', undefined, 'حذف هذه الشريحة نهائيًا؟')} className="px-2 py-1 text-red-600 hover:underline">حذف</button>
          </div>
        )}
      </div>

      {/* معاينة حيّة كما ستظهر في الرئيسية */}
      <div className={`relative isolate flex flex-col justify-center overflow-hidden rounded-2xl bg-[#07110b] p-6 text-white ${d.placement === 'hero' ? 'min-h-48' : 'min-h-36'} ${d.text_align === 'center' ? 'items-center text-center' : ''}`}>
        {d.image_url && <>
          <img src={d.image_url} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
          {d.show_text && <div aria-hidden className={`absolute inset-0 -z-10 ${d.text_align === 'center' ? 'bg-black/45' : 'bg-gradient-to-l from-black/80 via-black/50 to-black/10'}`} />}
        </>}
        {d.show_text ? <>
          {d.badge && <span className="w-fit rounded-full border border-brand/30 bg-brand/10 px-2 py-0.5 text-[11px] text-brand">{d.badge}</span>}
          <div className="mt-2 text-xl font-bold">{d.title || 'العنوان'}</div>
          {d.subtitle && <div className="mt-1 whitespace-pre-line text-sm text-white/80">{d.subtitle}</div>}
          {d.button_text && <span className="btn mt-3 w-fit px-4 py-2 text-sm">{d.button_text}</span>}
        </> : !d.image_url && <div className="text-sm text-white/60">ارفع صورة (النص مخفي)</div>}
        {uploading && <div className="absolute inset-0 grid place-items-center bg-black/60 text-sm font-bold">جارٍ رفع الصورة…</div>}
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => file.current?.click()} disabled={uploading} className="btn-ghost">
          {d.image_url ? 'تغيير الصورة' : 'رفع صورة من الجهاز'}
        </button>
        {d.image_url && <button type="button" onClick={() => set('image_url', null)} className="btn-ghost text-red-600">إزالة الصورة</button>}
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
        <span className="self-center text-xs text-neutral-500">يُفضَّل صورة عريضة (مثل 1600×600). تُصغَّر تلقائيًا.</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {d.placement === 'section' && (
          <label className="space-y-1 text-sm sm:col-span-2">مكانه في الرئيسية
            <select value={d.after_category_id ?? ''} onChange={(e) => set('after_category_id', e.target.value || null)} className="input">
              <option value="">بعد بطاقات الأقسام (قبل أول صف)</option>
              {cats.map((c) => <option key={c.id} value={c.id}>بعد صف «{c.name}»</option>)}
            </select></label>
        )}
        <label className="space-y-1 text-sm sm:col-span-2">العنوان *<input value={d.title} onChange={(e) => set('title', e.target.value)} required maxLength={120} className="input" placeholder="مثال: عروض نهاية الأسبوع" />
          {!d.show_text && <span className="block text-xs text-neutral-500">النص مخفي: العنوان للتعريف في اللوحة ولقارئات الشاشة فقط</span>}</label>
        <div className="flex flex-wrap items-center gap-4 text-sm sm:col-span-2">
          <label className="flex items-center gap-2"><input type="checkbox" checked={d.show_text} onChange={(e) => set('show_text', e.target.checked)} /> إظهار النص فوق الصورة</label>
          <span className="flex items-center gap-2">المحاذاة:
            {(['center', 'start'] as const).map((a) => <label key={a} className="flex items-center gap-1"><input type="radio" checked={d.text_align === a} onChange={() => set('text_align', a)} />{a === 'center' ? 'وسط' : 'يمين'}</label>)}
          </span>
        </div>
        <label className="space-y-1 text-sm sm:col-span-2">الوصف<textarea value={d.subtitle ?? ''} onChange={(e) => set('subtitle', e.target.value)} maxLength={300} rows={2} className="input" placeholder="سطر أو سطران تحت العنوان" /></label>
        <label className="space-y-1 text-sm">الشارة (اختياري)<input value={d.badge ?? ''} onChange={(e) => set('badge', e.target.value)} maxLength={60} className="input" placeholder="تسليم فوري" /></label>
        <label className="flex items-center gap-2 self-end pb-3 text-sm"><input type="checkbox" checked={d.is_active} onChange={(e) => set('is_active', e.target.checked)} /> ظاهرة في الموقع</label>
        <label className="space-y-1 text-sm">نص الزر (اختياري)<input value={d.button_text ?? ''} onChange={(e) => set('button_text', e.target.value)} maxLength={40} className="input" placeholder="تسوّق الآن" /></label>
        <label className="space-y-1 text-sm">رابط الزر<input value={d.button_link ?? ''} onChange={(e) => set('button_link', e.target.value)} maxLength={500} dir="ltr" className="input" placeholder="/products أو https://…" />
          <span className="block text-xs text-neutral-500">صفحة من موقعك تبدأ بـ / (مثل /products/netflix) أو رابط https</span></label>
      </div>

      {msg && <p role="status" className={`rounded-lg p-2 text-sm ${msg.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{msg.t}</p>}
      <button className="btn" disabled={busy || uploading}>{busy ? '…' : isNew ? 'إضافة الشريحة' : 'حفظ التعديلات'}</button>
    </form>
  );
}

function Group({ slides, placement, cats, max }: { slides: Slide[]; placement: Slide['placement']; cats: Cat[]; max: number }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="space-y-4">
      {slides.map((s, i) => <SlideForm key={`${s.id}-${s.sort_order}-${s.after_category_id}`} initial={s} index={i} total={slides.length} cats={cats} />)}
      {adding ? <SlideForm initial={emptyFor(placement)} onDone={() => setAdding(false)} cats={cats} />
        : slides.length < max && <button type="button" onClick={() => setAdding(true)} className="btn-ghost w-full py-3">+ {placement === 'hero' ? 'إضافة شريحة للبانر العلوي' : 'إضافة بانر بين الأقسام'}</button>}
    </div>
  );
}

export default function BannerEditor({ slides, categories }: { slides: Slide[]; categories: Cat[] }) {
  const [tab, setTab] = useState<Slide['placement']>('hero');
  const hero = slides.filter((s) => s.placement === 'hero'), section = slides.filter((s) => s.placement === 'section');
  return (
    <div className="space-y-4">
      <div className="flex rounded-xl border border-neutral-200 bg-surface p-1 text-sm" role="tablist">
        {([['hero', `البانر العلوي (${hero.length})`], ['section', `بانرات بين الأقسام (${section.length})`]] as const).map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`flex-1 rounded-lg px-3 py-2 ${tab === k ? 'bg-brand font-semibold text-brand-ink' : 'text-neutral-500 hover:text-neutral-900'}`}>{label}</button>
        ))}
      </div>
      <p className="text-sm text-neutral-500">{tab === 'hero'
        ? 'بعرض الشاشة كاملًا أعلى الرئيسية، ويتبدل تلقائيًا إن كانت أكثر من شريحة. يُفضَّل صورة عريضة (مثل 1600×700).'
        : 'بانر عريض يظهر بين صفوف الأقسام. اختر لكل بانر القسم الذي يظهر بعده لتغيير مكانه. يُفضَّل صورة عريضة (مثل 1600×500).'}</p>
      {tab === 'hero' ? <Group slides={hero} placement="hero" cats={categories} max={10} /> : <Group slides={section} placement="section" cats={categories} max={20} />}
    </div>
  );
}
