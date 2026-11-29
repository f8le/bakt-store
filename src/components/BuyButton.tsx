'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { useCart } from './CartProvider';

export default function BuyButton({ productId, slug, inStock }: { productId: string; slug: string; inStock: boolean }) {
  const { add, items } = useCart();
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [added, setAdded] = useState(false);
  const idem = useRef(crypto.randomUUID()); // ضغطات متتالية = نفس الطلب
  const inCart = items.find((l) => l.productId === productId)?.quantity ?? 0;

  function addToCart() {
    setError('');
    const r = add(productId, qty);
    if (!r.ok) return setError(r.reason ?? 'تعذّرت الإضافة');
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

  if (!inStock) return <button className="btn w-full" disabled>غير متوفر حاليًا</button>;
  return (
    <div className="space-y-3">
      <label className="flex items-center gap-3 text-sm">الكمية
        <select value={qty} onChange={(e) => setQty(Number(e.target.value))} className="input w-24 py-2">
          {[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}
        </select>
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        <button onClick={addToCart} className="btn text-lg">{added ? '✓ أُضيف للسلة' : 'أضف للسلة'}</button>
        <button onClick={buyNow} disabled={loading} className="btn-ghost py-3 text-base font-bold">{loading ? 'جارٍ إنشاء الطلب…' : 'اشترِ الآن'}</button>
      </div>
      {inCart > 0 && <p className="text-sm text-neutral-500">في سلتك {inCart} من هذا المنتج. <Link href="/cart" className="text-accent hover:underline">عرض السلة</Link></p>}
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}
