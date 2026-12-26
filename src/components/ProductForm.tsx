'use client';
import { useState } from 'react';
import { Switch } from './motion-controls';
import { usePathname, useRouter } from 'next/navigation';
import { setPending } from '@/lib/pending-nav';
import { toHalalas, toSar } from '@/lib/admin-list';
import ImageManager from './ImageManager';

type Cat = { id: string; name: string };
type P = { id?: string; name?: string; slug?: string; description?: string | null; image_url?: string | null; images?: string[] | null; price_halalas?: number; compare_at_halalas?: number | null;
  category_id?: string | null; duration?: string | null; product_type?: string; features?: unknown; delivery_instructions?: string | null; is_active?: boolean; allow_backorder?: boolean; backorder_eta?: string };

export default function ProductForm({ product, categories }: { product?: P; categories: Cat[] }) {
  const router = useRouter();
  const path = usePathname();
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const editing = !!product?.id;
  const [images, setImages] = useState<string[]>([product?.image_url, ...(product?.images ?? [])].filter((x): x is string => !!x));
  const [backorder, setBackorder] = useState(product?.allow_backorder ?? false);
  const [uploading, setUploading] = useState(0);
  const feats = Array.isArray(product?.features) ? (product!.features as string[]).join('\n') : '';

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErr('');
    const f = new FormData(e.currentTarget);
    const price = toHalalas(String(f.get('price')));
    const cmpRaw = String(f.get('compare')).trim();
    const cmp = cmpRaw ? toHalalas(cmpRaw) : null;
    if (price === null || (cmpRaw && cmp === null)) return setErr('السعر غير صالح (مثال: 25 أو 25.50)');
    const s = (k: string) => String(f.get(k) ?? '').trim() || null;
    const body = {
      name: String(f.get('name')).trim(), slug: String(f.get('slug')).trim().toLowerCase(), description: s('description'), image_url: images[0] ?? null, images: images.slice(1),
      price_halalas: price, compare_at_halalas: cmp, category_id: s('category_id'), duration: s('duration'), product_type: String(f.get('product_type')),
      features: String(f.get('features')).split('\n').map((x) => x.trim()).filter(Boolean), delivery_instructions: s('delivery_instructions'), is_active: f.get('is_active') === 'on',
      allow_backorder: f.get('allow_backorder') === 'on', backorder_eta: s('backorder_eta') ?? 'خلال 24 ساعة',
    };
    setBusy(true);
    const res = await fetch(editing ? `/api/admin/products/${product!.id}` : '/api/admin/products', { method: editing ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (!res?.ok) { setBusy(false); return setErr(data?.error ?? 'تعذّر الحفظ، تأكد من الاتصال'); }
    setPending({ from: path, to: '/admin/products' });
    router.push('/admin/products'); router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Part title="الأساسيات">
        <label className="space-y-1.5 text-sm md:col-span-2">اسم المنتج<input name="name" required maxLength={120} defaultValue={product?.name} className="input mt-1.5" /></label>
        <label className="space-y-1.5 text-sm">القسم<select name="category_id" defaultValue={product?.category_id ?? ''} className="input mt-1.5"><option value="">بدون</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="space-y-1.5 text-sm">النوع<select name="product_type" defaultValue={product?.product_type ?? 'code'} className="input mt-1.5">
          <option value="code">كود</option><option value="account">حساب</option><option value="subscription">اشتراك</option><option value="key">مفتاح تفعيل</option></select></label>
        <label className="space-y-1.5 text-sm">المدة (اختياري)<input name="duration" maxLength={60} defaultValue={product?.duration ?? ''} className="input mt-1.5" placeholder="شهر / سنة" /></label>
        <label className="space-y-1.5 text-sm">رابط المنتج بالإنجليزية<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" title="حروف إنجليزية صغيرة وأرقام وشرطات" maxLength={100} defaultValue={product?.slug} className="input mt-1.5" dir="ltr" placeholder="netflix-1-month" /></label>
      </Part>
      <Part title="السعر">
        <label className="space-y-1.5 text-sm">السعر (ر.س)<input name="price" required inputMode="decimal" defaultValue={toSar(product?.price_halalas)} className="input mt-1.5 text-lg font-bold tabular-nums" dir="ltr" placeholder="25.00" /></label>
        <label className="space-y-1.5 text-sm">السعر قبل الخصم (اختياري)<input name="compare" inputMode="decimal" defaultValue={toSar(product?.compare_at_halalas)} className="input mt-1.5 text-lg tabular-nums" dir="ltr" /></label>
      </Part>
      <section className="card p-4"><ImageManager initial={images} onChange={setImages} onUploading={setUploading} /></section>
      <Part title="الوصف">
        <label className="space-y-1.5 text-sm md:col-span-2">وصف المنتج<textarea name="description" rows={4} maxLength={5000} defaultValue={product?.description ?? ''} className="input mt-1.5" /></label>
        <label className="space-y-1.5 text-sm md:col-span-2">المميزات (سطر لكل ميزة، حتى 12)<textarea name="features" rows={4} defaultValue={feats} className="input mt-1.5" /></label>
      </Part>
      <Part title="التسليم">
        <label className="space-y-1.5 text-sm md:col-span-2">تعليمات بعد الشراء (تظهر للمشتري فقط)<textarea name="delivery_instructions" rows={4} maxLength={3000} defaultValue={product?.delivery_instructions ?? ''} className="input mt-1.5" /></label>
        <Switch name="allow_backorder" checked={backorder} onChange={setBackorder} className="md:col-span-2" label={<b>يُباع بلا مخزون (تسليم يدوي)</b>}
          hint="إن توفر مخزون يُسلَّم فورًا، وإن نفد يبقى قابلًا للشراء وينتظر الطلب حتى تضيف الكود في المخزون فيُسلَّم تلقائيًا." />
        <label className={`space-y-1.5 text-sm md:col-span-2 ${backorder ? 'block' : 'hidden'}`}>مدة التسليم التي تظهر للعميل عند النفاد
          <input name="backorder_eta" maxLength={40} defaultValue={product?.backorder_eta ?? 'خلال 24 ساعة'} className="input mt-1.5" placeholder="خلال 24 ساعة" /></label>
      </Part>
      <section className="card p-4"><Switch name="is_active" defaultChecked={product?.is_active ?? true} label={<b>المنتج نشط</b>} hint="ظاهر للعملاء في المتجر" /></section>
      {/* شريط الحفظ ثابت فوق الشريط السفلي. الهامش في النهاية لزر واتساب */}
      <div className="save-bar sticky bottom-[calc(var(--tabbar)+.5rem)] z-10 space-y-2 rounded-2xl border border-neutral-200 bg-surface/95 p-3 pe-20 backdrop-blur">
        {err && <p role="alert" className="rounded-lg bg-red-50 p-2.5 text-sm text-red-700">{err}</p>}
        <button className="btn w-full" disabled={busy || uploading > 0}>{uploading > 0 ? 'انتظر اكتمال رفع الصور…' : busy ? 'جارٍ الحفظ…' : editing ? 'حفظ التعديلات' : 'إضافة المنتج'}</button>
      </div>
    </form>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="card space-y-3 p-4"><h2 className="font-bold">{title}</h2><div className="grid gap-4 md:grid-cols-2">{children}</div></section>;
}
