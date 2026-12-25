import type { Metadata } from 'next';
import Link from 'next/link';
import { listCategories, listProducts } from '@/lib/storefront';
import Reveal from '@/components/Reveal';
import ProductCard from '@/components/ProductCard';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'المنتجات', alternates: { canonical: '/products' } };

export default async function Products({ searchParams }: { searchParams: Promise<{ q?: string; c?: string }> }) {
  const { q, c } = await searchParams;
  const categories = await listCategories();
  const cat = categories.find((x) => x.slug === c);
  const products = await listProducts({ q: q?.trim() || undefined, categoryId: cat?.id });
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
          <Link href="/products" className={`rounded-full border px-3 py-1 ${!cat ? 'border-brand bg-brand font-semibold text-brand-ink' : 'border-neutral-200 bg-surface hover:border-brand/60'}`}>الكل</Link>
          {categories.map((x) => (
            <Link key={x.id} href={`/products?c=${x.slug}`} className={`rounded-full border px-3 py-1 ${cat?.id === x.id ? 'border-brand bg-brand font-semibold text-brand-ink' : 'border-neutral-200 bg-surface hover:border-brand/60'}`}>{x.name}</Link>
          ))}
        </div>
      )}
      {products.length === 0
        ? <p className="card p-10 text-center text-neutral-500">لا توجد نتائج.</p>
        : <Reveal key={`${cat?.id}|${q}`} className="grid grid-cols-2 gap-3 md:grid-cols-4">{products.map((p) => <div key={p.id} data-reveal><ProductCard p={p} /></div>)}</Reveal>}
    </div>
  );
}
