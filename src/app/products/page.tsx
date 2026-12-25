import type { Metadata } from 'next';
import Link from 'next/link';
import { searchProducts } from '@/lib/search';
import { listCategories, listProducts, type Product } from '@/lib/storefront';
import Tilt from '@/components/Tilt';
import Reveal from '@/components/Reveal';
import ProductCard from '@/components/ProductCard';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'المنتجات', alternates: { canonical: '/products' } };

export default async function Products({ searchParams }: { searchParams: Promise<{ q?: string; c?: string }> }) {
  const { q, c } = await searchParams;
  const categories = await listCategories();
  const cat = categories.find((x) => x.slug === c);
  const query = q?.trim().slice(0, 50) ?? '';
  const all = await listProducts({ categoryId: cat?.id, limit: query ? 200 : undefined });
  const names = new Map(categories.map((x) => [x.id, x.name]));
  const products = query ? searchProducts(all.map((p) => ({ ...p, category: p.category_id ? names.get(p.category_id) : null })), query) : all;
  // بحث بلا نتيجة: نعرض من منتجات المتجر بدل صفحة فارغة (المتوفر أولًا)
  const suggested = query && !products.length ? (all.length ? all : await listProducts({ limit: 60 })).sort((a, b) => +b.in_stock - +a.in_stock).slice(0, 4) : [];
  const grid = (items: Product[]) => <Reveal key={`${cat?.id}|${q}`} className="grid grid-cols-2 gap-3 md:grid-cols-4">{items.map((p) => <div key={p.id} data-reveal><ProductCard p={p} /></div>)}</Reveal>;
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">المنتجات</h1>
      <form className="flex gap-2" action="/products">
        {cat && <input type="hidden" name="c" value={cat.slug} />}
        <input key={q} name="q" defaultValue={q ?? ''} maxLength={50} placeholder="ابحث عن منتج…" className="input" />
        <button className="btn">بحث</button>
      </form>
      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2 text-sm">
          <Tilt><Link href="/products" className={`block rounded-full border px-3 py-1 ${!cat ? 'border-brand bg-brand font-semibold text-brand-ink' : 'border-neutral-200 bg-surface hover:border-brand/60'}`}>الكل</Link></Tilt>
          {categories.map((x) => (
            <Tilt key={x.id}><Link href={`/products?c=${x.slug}`} className={`block rounded-full border px-3 py-1 ${cat?.id === x.id ? 'border-brand bg-brand font-semibold text-brand-ink' : 'border-neutral-200 bg-surface hover:border-brand/60'}`}>{x.name}</Link></Tilt>
          ))}
        </div>
      )}
      {products.length > 0 ? grid(products) : !query ? <p className="card p-10 text-center text-neutral-500">لا توجد منتجات هنا حاليًا.</p> : (
        <>
          <p className="card p-6 text-center text-neutral-500">ما لقينا نتيجة لـ «<b className="text-neutral-900">{query}</b>». جرّب كلمة ثانية أو اختر قسمًا من فوق.</p>
          {suggested.length > 0 && <><h2 className="text-lg font-bold">من منتجاتنا</h2>{grid(suggested)}</>}
        </>
      )}
    </div>
  );
}
