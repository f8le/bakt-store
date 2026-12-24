'use client';
import Link from 'next/link';
import { QtyStepper, Spinner, shake } from '@/components/motion';
import { useEffect, useRef, useState } from 'react';
import { useCart } from '@/components/CartProvider';
import { formatSAR } from '@/lib/format';
import type { Product } from '@/lib/storefront';

type Quote = {
  lines: { product_id: string; available: boolean; in_stock: boolean }[];
  subtotal: number; discount: number; total: number; coupon?: { code: string; error: string | null; message: string | null };
};

export default function CartView({ loggedIn }: { loggedIn: boolean }) {
  const { items, ready, setQty, remove, clear } = useCart();
  const [products, setProducts] = useState<Record<string, Product>>({});
  const [loaded, setLoaded] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState<string | null>(null);     // الكوبون المطبَّق
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const idem = useRef<string | null>(null);
  const idsKey = items.map((l) => l.productId).sort().join(',');
  const cartKey = JSON.stringify(items);

  // بيانات العرض (الاسم والصورة والسعر الحالي)
  useEffect(() => {
    if (!ready) return;
    if (!idsKey) { setProducts({}); setLoaded(true); return; }
    let alive = true;
    fetch(`/api/products/by-ids?ids=${idsKey}`).then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { products: Product[] }) => { if (alive) { setProducts(Object.fromEntries(d.products.map((p) => [p.id, p]))); setLoaded(true); } })
      .catch(() => alive && setLoaded(true));
    return () => { alive = false; };
  }, [idsKey, ready]);

  // المجموع والخصم من السيرفر (للمسجّلين). أي تغيير في السلة = مفتاح طلب جديد
  useEffect(() => {
    idem.current = null;
    if (!loggedIn || !ready || items.length === 0) { setQuote(null); return; }
    let alive = true;
    const t = setTimeout(async () => {
      const r = await fetch('/api/cart/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items, ...(coupon ? { couponCode: coupon } : {}) }) }).catch(() => null);
      const d = await r?.json().catch(() => null);
      if (!alive) return;
      if (r?.ok) setQuote(d); else { setQuote(null); if (d?.error) setError(d.error); }
    }, 250);
    return () => { alive = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartKey, coupon, loggedIn, ready]);

  const rows = items.map((l) => ({ ...l, p: products[l.productId], q: quote?.lines.find((x) => x.product_id === l.productId) }));
  const unavailable = rows.filter((r) => loaded && (!r.p || (r.q ? !r.q.available : false)));
  const outOfStock = rows.filter((r) => r.p && (r.q ? !r.q.in_stock : !r.p.in_stock));
  const localSubtotal = rows.reduce((s, r) => s + (r.p ? r.p.price_halalas * r.quantity : 0), 0);
  const couponErr = quote?.coupon?.error ? quote.coupon.message : null;
  const couponBox = useRef<HTMLInputElement>(null);
  useEffect(() => { if (coupon && couponErr) shake(couponBox.current); }, [coupon, couponErr]); // Code Shake للكوبون المرفوض
  const canCheckout = items.length > 0 && unavailable.length === 0 && outOfStock.length === 0 && !busy;

  function applyCoupon(e: React.FormEvent) {
    e.preventDefault(); setError('');
    const c = couponInput.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,30}$/.test(c)) return setError('صيغة الكوبون غير صحيحة');
    setCoupon(c);
  }

  async function checkout() {
    if (!loggedIn) { window.location.href = '/login?next=/cart'; return; }
    setBusy(true); setError('');
    idem.current ??= crypto.randomUUID();
    try {
      const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idem.current },
        body: JSON.stringify({ items, ...(coupon && !couponErr ? { couponCode: coupon } : {}) }) });
      const d = await r.json().catch(() => ({}));
      if (r.status === 401) { window.location.href = '/login?next=/cart'; return; }
      if (!r.ok) { setError(d.error ?? 'تعذّر إنشاء الطلب'); setBusy(false); return; }
      // الطلب أُنشئ؛ نفرّغ السلة (وننتظر حفظها في الحساب قبل الانتقال) ثم الدفع في الصفحة التالية
      await fetch('/api/me/cart', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: [] }) }).catch(() => null);
      clear();
      window.location.href = `/pay/${d.orderId}`;
    } catch { setError('تحقق من اتصالك بالإنترنت وحاول مجددًا'); setBusy(false); }
  }

  if (!ready || (items.length > 0 && !loaded)) return <div className="card h-40 animate-pulse bg-neutral-100" />;
  if (items.length === 0) return (
    <div className="card flex flex-col items-center gap-5 px-6 py-10 text-center">
      {/* خلفية فاتحة ثابتة: خطوط الرسمة سوداء فلا تظهر على الداكن */}
      <div className="grid h-56 w-56 place-items-center rounded-full bg-[#e6faee]">
        <img src="/illustrations/empty-cart.webp" alt="" width={176} height={155} className="w-44 [filter:hue-rotate(-45deg)_saturate(1.15)]" />
      </div>
      <p className="text-xl font-bold">سلتك فارغة</p>
      <Link href="/products" className="btn">تصفّح المنتجات</Link>
      <a href="https://icons8.com" target="_blank" rel="noopener noreferrer" className="text-[11px] text-neutral-500 hover:underline">الرسمة من Icons8</a>
    </div>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <ul className="space-y-3">
        {rows.map(({ productId, quantity, p, q }) => {
          const gone = !p || (q && !q.available);
          const noStock = !gone && (q ? !q.in_stock : !p!.in_stock);
          return (
            <li key={productId} className="card flex gap-3 p-3">
              <Link href={p ? `/products/${p.slug}` : '#'} className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-brand/10 to-brand/30">
                {p?.image_url ? <img src={p.image_url} alt="" className="h-full w-full object-cover" /> : <span className="text-2xl font-bold text-brand/60">{p?.name.slice(0, 1) ?? '?'}</span>}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-start justify-between gap-2">
                  {p ? <Link href={`/products/${p.slug}`} className="font-semibold hover:text-accent">{p.name}</Link> : <span className="text-neutral-500">منتج لم يعد متاحًا</span>}
                  <button onClick={() => remove(productId)} className="text-xs text-neutral-500 hover:text-red-600">حذف</button>
                </div>
                {p && <div className="text-sm text-neutral-500">{formatSAR(p.price_halalas)} للقطعة</div>}
                {gone && <div className="text-xs text-red-600">احذفه من السلة للمتابعة</div>}
                {noStock && <div className="text-xs text-red-600">غير متوفر بهذه الكمية حاليًا</div>}
                <div className="mt-auto flex items-center justify-between gap-2">
                  {!gone && (
                    <QtyStepper size="sm" value={quantity} onChange={(n) => setQty(productId, n)} />
                  )}
                  {p && <span className="font-bold">{formatSAR(p.price_halalas * quantity)}</span>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <aside className="card h-fit space-y-4 p-4 lg:sticky lg:top-20">
        <h2 className="font-bold">ملخص الطلب</h2>
        {loggedIn ? (
          <form onSubmit={applyCoupon} className="space-y-1">
            <div className="flex gap-2">
              <input ref={couponBox} value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="كود الخصم" maxLength={30} dir="ltr" className="input py-2 font-mono uppercase" aria-label="كود الخصم" />
              {coupon && !couponErr
                ? <button type="button" onClick={() => { setCoupon(null); setCouponInput(''); }} className="btn-ghost whitespace-nowrap">إزالة</button>
                : <button className="btn-ghost whitespace-nowrap">تطبيق</button>}
            </div>
            {coupon && couponErr && <p className="text-xs text-red-600">{couponErr}</p>}
            {coupon && quote && !couponErr && quote.discount > 0 && <p className="text-xs text-green-700">تم تطبيق <span dir="ltr" className="font-mono">{coupon}</span></p>}
          </form>
        ) : <p className="text-xs text-neutral-500">سجّل الدخول لاستخدام كوبون خصم.</p>}
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between"><dt className="text-neutral-500">المجموع</dt><dd>{formatSAR(quote?.subtotal ?? localSubtotal)}</dd></div>
          {!!quote?.discount && !couponErr && <div className="flex justify-between text-green-700"><dt>الخصم</dt><dd>−{formatSAR(quote.discount)}</dd></div>}
          <div className="flex justify-between border-t border-neutral-200 pt-2 text-base"><dt>الإجمالي</dt><dd className="font-bold">{formatSAR(quote && !couponErr ? quote.total : quote?.subtotal ?? localSubtotal)}</dd></div>
        </dl>
        <button onClick={checkout} disabled={!canCheckout} className="btn w-full">{busy ? <Spinner label="جارٍ إنشاء الطلب" /> : loggedIn ? 'إتمام الشراء' : 'سجّل الدخول لإتمام الشراء'}</button>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{error}</p>}
        <p className="text-xs text-neutral-500">الأسعار تُؤكَّد عند إنشاء الطلب. يُسلَّم كل منتج تلقائيًا في حسابك بعد الدفع.</p>
      </aside>
    </div>
  );
}
