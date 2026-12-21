'use client';
import Link from 'next/link';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { useCart } from './CartProvider';
import WishlistButton from './WishlistButton';
import { Dots, RollingNumber, pop } from './motion';

type Props = { productId: string; slug: string; inStock: boolean; name: string; price: string; compareAt?: string | null };

const CartIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 7h15l-1.5 8.5a2 2 0 0 1-2 1.5H9a2 2 0 0 1-2-1.6L5 3H2" /><circle cx="9.5" cy="20.5" r="1" /><circle cx="17.5" cy="20.5" r="1" />
  </svg>
);

/**
 * صندوق الشراء: كمية بأزرار +/−، و«أضف للسلة» و«اشترِ الآن».
 * عند خروجه من الشاشة أثناء التمرير يظهر شريط ثابت أسفل الشاشة بالسعر والمفضلة والزرين.
 */
export default function BuyButton({ productId, slug, inStock, name, price, compareAt }: Props) {
  const { add, items } = useCart();
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [added, setAdded] = useState(false);
  const [showBar, setShowBar] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const idem = useRef(crypto.randomUUID()); // ضغطات متتالية = نفس الطلب
  const inCart = items.find((l) => l.productId === productId)?.quantity ?? 0;

  // الشريط الثابت يظهر فقط حين يكون الصندوق خارج الشاشة
  useEffect(() => {
    const el = box.current;
    if (!el || !inStock) return;
    // الهامش العلوي = ارتفاع الشريط العلوي الثابت، فالصندوق المختفي خلفه يُعد خارج الشاشة
    const io = new IntersectionObserver(([e]) => setShowBar(!e.isIntersecting), { threshold: 0, rootMargin: '-80px 0px 0px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [inStock]);
  // يرفع زر واتساب العائم فوق الشريط
  useEffect(() => {
    document.body.classList.toggle('buy-bar-visible', showBar);
    return () => document.body.classList.remove('buy-bar-visible');
  }, [showBar]);

  function addToCart(e?: React.MouseEvent<HTMLButtonElement>) {
    setError('');
    const r = add(productId, qty);
    if (!r.ok) return setError(r.reason ?? 'تعذّرت الإضافة');
    pop(e?.currentTarget.querySelector('svg'), 1.35);
    setAdded(true); setTimeout(() => setAdded(false), 2500);
  }

  // الشراء المباشر: طلب بهذا المنتج وحده (لا يمس السلة)
  async function buyNow() {
    if (loading) return;
    setLoading(true); setError('');
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idem.current },
        body: JSON.stringify({ items: [{ productId, quantity: qty }] }),
      });
      if (res.status === 401) { window.location.href = `/login?next=${encodeURIComponent(`/products/${slug}`)}`; return; }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error ?? 'تعذّر إنشاء الطلب'); setLoading(false); return; }
      idem.current = crypto.randomUUID(); // الشراء التالي طلب جديد
      window.location.href = `/pay/${data.orderId}`;
    } catch { setError('تحقق من اتصالك بالإنترنت وحاول مجددًا'); setLoading(false); }
  }

  if (!inStock) return (
    <div className="card space-y-2 p-4 text-center">
      <button className="btn w-full" disabled>غير متوفر حاليًا</button>
      <p className="text-xs text-neutral-500">أضفه للمفضلة لتعود إليه عند توفره.</p>
    </div>
  );

  const addLabel = added ? '✓ أُضيف للسلة' : 'أضف للسلة';
  return (
    <>
      <div ref={box} className="card space-y-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-medium">الكمية</span>
          <div className="flex items-center rounded-xl border border-neutral-300" role="group" aria-label="الكمية">
            <button type="button" aria-label="زيادة" disabled={qty >= 5} onClick={() => setQty(qty + 1)} className="grid h-10 w-10 place-items-center text-lg disabled:opacity-30">+</button>
            <output aria-live="polite" className="grid w-10 place-items-center text-lg font-bold"><RollingNumber value={qty} /></output>
            <button type="button" aria-label="إنقاص" disabled={qty <= 1} onClick={() => setQty(qty - 1)} className="grid h-10 w-10 place-items-center text-lg disabled:opacity-30">−</button>
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <button onClick={addToCart} className="btn py-3.5 text-base"><CartIcon />{addLabel}</button>
          <button onClick={buyNow} disabled={loading} className="btn-ghost border-2 border-brand py-3 text-base font-bold">{loading ? <Dots label="جارٍ إنشاء الطلب" /> : 'اشترِ الآن'}</button>
        </div>
        {inCart > 0 && <p className="text-center text-sm text-neutral-500">في سلتك {inCart} من هذا المنتج · <Link href="/cart" className="font-semibold text-accent hover:underline">إتمام الشراء</Link></p>}
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      </div>

      {/* الشريط الثابت أسفل الشاشة */}
      <div aria-hidden={!showBar} className={`fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-page/95 backdrop-blur-lg transition-transform duration-300 ${showBar ? 'translate-y-0' : 'pointer-events-none invisible translate-y-[120%]'}`}>
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">{name}</div>
            <div className="flex items-baseline gap-2"><span className="font-bold tabular-nums">{price}</span>{compareAt && <s className="hidden text-xs text-neutral-400 sm:inline">{compareAt}</s>}{qty > 1 && <span className="text-xs text-neutral-500">× <RollingNumber value={qty} /></span>}</div>
          </div>
          <WishlistButton productId={productId} variant="icon" tabIndex={showBar ? 0 : -1} />
          <button tabIndex={showBar ? 0 : -1} onClick={buyNow} disabled={loading} className="btn-ghost h-11 shrink-0 border-2 border-brand px-3 font-bold sm:px-4">{loading ? <Dots label="جارٍ إنشاء الطلب" /> : 'اشترِ الآن'}</button>
          {/* على الجوال أيقونة السلة فقط ليتسع الشريط */}
          <button tabIndex={showBar ? 0 : -1} onClick={addToCart} aria-label={added ? 'أُضيف للسلة' : 'أضف للسلة'} className="btn h-11 shrink-0 px-3 sm:px-4">{added ? '✓' : <CartIcon />}<span className="hidden sm:inline">{added ? 'أُضيف' : 'أضف للسلة'}</span></button>
        </div>
      </div>
    </>
  );
}
