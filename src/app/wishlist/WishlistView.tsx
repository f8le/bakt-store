'use client';
import Icon from '@/components/Icon';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import ProductCard from '@/components/ProductCard';
import { useWishlist } from '@/components/WishlistProvider';
import type { Product } from '@/lib/storefront';

export default function WishlistView({ loggedIn }: { loggedIn: boolean }) {
  const { ids, ready } = useWishlist();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [failed, setFailed] = useState(false);
  const key = [...ids].sort().join(',');

  useEffect(() => {
    if (!ready) return;
    if (!key) { setProducts([]); return; }
    let alive = true;
    fetch(`/api/products/by-ids?ids=${key}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { if (alive) { setProducts(d.products); setFailed(false); } })
      .catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [key, ready]);

  // نعرض بترتيب الإضافة (الأحدث أولًا)، ونخفي فورًا ما أُزيل من المفضلة
  const shown = products ? ids.map((id) => products.find((p) => p.id === id)).filter((p): p is Product => !!p) : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">المفضلة</h1>
        {!loggedIn && <p className="mt-1 text-sm text-neutral-500">محفوظة في هذا المتصفح. <Link href="/login?next=/wishlist" className="text-accent hover:underline">سجّل الدخول</Link> لحفظها في حسابك والوصول لها من أي جهاز.</p>}
      </div>
      {failed ? <p className="card p-10 text-center text-neutral-500">تعذّر تحميل المفضلة، حدّث الصفحة.</p>
        : !ready || products === null ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="card aspect-[3/4] animate-pulse bg-neutral-100" />)}</div>
        ) : shown.length === 0 ? (
          <div className="card space-y-4 p-10 text-center">
            <p className="text-neutral-500">لا توجد منتجات في المفضلة بعد. اضغط <Icon name="heart" className="inline h-4 w-4 align-text-bottom" /> على أي منتج لحفظه هنا.</p>
            <Link href="/products" className="btn">تصفّح المنتجات</Link>
          </div>
        ) : <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{shown.map((p) => <ProductCard key={p.id} p={p} />)}</div>}
    </div>
  );
}
