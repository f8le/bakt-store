import type { Metadata } from 'next';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { listCategories, listProducts } from '@/lib/storefront';
import ProductCard from '@/components/ProductCard';
import SearchBox from '@/components/SearchBox';
import EmptyState from '@/components/ui/EmptyState';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'المنتجات', alternates: { canonical: '/products' } };
const i = (n: number) => ({ '--i': n }) as CSSProperties;

export default async function Products({ searchParams }: { searchParams: Promise<{ q?: string; c?: string }> }) {
  const { q, c } = await searchParams;
  const categories = await listCategories();
  const cat = categories.find((x) => x.slug === c);
  const query = q?.trim() || undefined;
  const products = await listProducts({ q: query, categoryId: cat?.id });
  return (
    <div className="space-y-5">
      <h1 className="anim-rise text-2xl font-bold">المنتجات</h1>
      <div className="anim-rise" style={i(1)}><SearchBox q={q ?? ''} category={cat?.slug} /></div>
      {categories.length > 0 && (
        <nav className="anim-rise flex flex-wrap gap-2" style={i(2)} aria-label="التصنيفات">
          <Link href="/products" className="chip" data-active={!cat} aria-current={!cat ? 'page' : undefined}>الكل</Link>
          {categories.map((x) => (
            <Link key={x.id} href={`/products?c=${x.slug}`} className="chip" data-active={cat?.id === x.id} aria-current={cat?.id === x.id ? 'page' : undefined}>{x.name}</Link>
          ))}
        </nav>
      )}
      {query && <p className="anim-fade text-sm text-ink-2" role="status">{products.length} نتيجة للبحث عن «{query}»</p>}
      {products.length === 0
        ? <EmptyState title="لا توجد نتائج" text="جرّب كلمة أخرى أو اعرض كل المنتجات." href="/products" action="عرض كل المنتجات" />
        : <div key={`${cat?.id ?? 'all'}|${query ?? ''}`} className="grid grid-cols-2 gap-3 md:grid-cols-4">{products.map((p, n) => <ProductCard key={p.id} p={p} index={n} />)}</div>}
    </div>
  );
}
