import type { Product } from '@/lib/storefront';
import ProductCard from './ProductCard';
import Rail from './Rail';

/** صف منتجات في الرئيسية: بطاقتان كاملتان بعرض الجوال، ويتحرك تلقائيًا */
export default function ProductRow({ id, title, href, items }: { id: string; title: string; href: string; items: Product[] }) {
  return (
    <Rail id={id} title={title} href={href} auto gap="gap-2">
      {items.map((p) => (
        <div key={p.id} data-reveal className="w-[calc(50%-4px)] shrink-0 snap-start sm:w-[200px]"><ProductCard p={p} compact /></div>
      ))}
    </Rail>
  );
}
