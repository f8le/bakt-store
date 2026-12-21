import Link from 'next/link';
import { formatSAR, TYPE_LABELS } from '@/lib/format';
import type { Product } from '@/lib/storefront';
import WishlistButton from './WishlistButton';

export default function ProductCard({ p }: { p: Product }) {
  const discount = p.compare_at_halalas && p.compare_at_halalas > p.price_halalas
    ? Math.round((1 - p.price_halalas / p.compare_at_halalas) * 100) : 0;
  return (
    // الزر خارج الرابط (لا يجوز عنصر تفاعلي داخل <a>)، ويُوضع فوقه بالـ absolute
    <div className="relative h-full">
    <Link href={`/products/${p.slug}`} className="card group flex h-full flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-brand/60 hover:shadow-[0_8px_30px_-12px_var(--color-brand)]">
      <div className="relative aspect-square overflow-hidden bg-gradient-to-br from-brand/10 to-brand/30">
        {p.image_url
          ? <img src={p.image_url} alt={p.name} loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
          : <div className="flex h-full items-center justify-center text-5xl font-bold text-brand/50">{p.name.slice(0, 1)}</div>}
        {discount > 0 && p.in_stock && <span className="absolute start-2 top-2 rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-brand-ink">-{discount}%</span>}
        {!p.in_stock && <div className="absolute inset-0 flex items-center justify-center bg-page/75 font-bold text-neutral-600 backdrop-blur-[2px]">غير متوفر</div>}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        {/* سطران محجوزان للاسم حتى تتساوى البطاقات */}
        <div className="line-clamp-2 min-h-[2.6rem] text-[0.95rem] font-semibold leading-snug transition group-hover:text-accent">{p.name}</div>
        <div className="truncate text-xs text-neutral-500">{[TYPE_LABELS[p.product_type], p.duration].filter(Boolean).join(' • ')}</div>
        {p.in_stock && p.has_stock === false && <div className="text-xs font-medium text-sky-700">يُسلَّم {p.backorder_eta}</div>}
        {p.rating_count > 0 && (
          <div className="flex items-center gap-1 text-xs text-neutral-500" aria-label={`التقييم ${Number(p.rating_avg).toFixed(1)} من 5، ${p.rating_count} تقييم`}>
            <span className="text-amber-400" aria-hidden="true">★</span>
            <b className="text-neutral-700">{Number(p.rating_avg).toFixed(1)}</b> ({p.rating_count})
          </div>
        )}
        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-2">
          <span className="text-base font-bold">{formatSAR(p.price_halalas)}</span>
          {discount > 0 && <s className="text-xs text-neutral-400">{formatSAR(p.compare_at_halalas!)}</s>}
        </div>
      </div>
    </Link>
    <div className="absolute end-2 top-2 z-10"><WishlistButton productId={p.id} /></div>
    </div>
  );
}
