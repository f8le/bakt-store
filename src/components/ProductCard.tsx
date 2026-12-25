import Icon from '@/components/Icon';
import Link from 'next/link';
import { formatSAR } from '@/lib/format';
import type { Product } from '@/lib/storefront';
import AddToCart from './AddToCart';
import Tilt from './Tilt';
import WishlistButton from './WishlistButton';

/** بطاقة المنتج. compact: نسخة صفوف الرئيسية (صورة واسم وسعر وزر فقط، بلا قلب وتقييم) */
export default function ProductCard({ p, compact = false }: { p: Product; compact?: boolean }) {
  const discount = p.compare_at_halalas && p.compare_at_halalas > p.price_halalas
    ? Math.round((1 - p.price_halalas / p.compare_at_halalas) * 100) : 0;
  return (
    // الأزرار خارج الرابط (لا يجوز عنصر تفاعلي داخل <a>)
    <Tilt className="card relative flex h-full flex-col p-1.5 hover:border-brand/60">
      <Link href={`/products/${p.slug}`} className="group flex flex-1 flex-col">
        <div className="relative aspect-square overflow-hidden rounded-xl bg-gradient-to-br from-brand/10 to-brand/30">
          {p.image_url
            ? <img src={p.image_url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
            : <div className="flex h-full items-center justify-center text-5xl font-bold text-brand/50">{p.name.slice(0, 1)}</div>}
          <span className="absolute end-2 top-2 rounded-full bg-brand px-2.5 py-0.5 text-[11px] font-semibold text-brand-ink">رقمي</span>
          {p.in_stock && p.has_stock === false && <span className="absolute inset-x-0 bottom-0 bg-black/65 px-2 py-1 text-center text-[11px] text-white">يُسلَّم {p.backorder_eta}</span>}
          {!p.in_stock && <div className="absolute inset-0 bg-page/60" />}
        </div>
        <div className="flex flex-1 flex-col px-0.5 pb-2 pt-3">
          {/* سطران محجوزان للاسم حتى تتساوى البطاقات */}
          <div className="line-clamp-2 min-h-[2.6rem] text-[0.95rem] font-medium leading-snug transition group-hover:text-accent">{p.name}</div>
          {!compact && p.rating_count > 0 && (
            <div className="mt-1 flex items-center gap-1 text-xs text-neutral-500" aria-label={`التقييم ${Number(p.rating_avg).toFixed(1)} من 5، ${p.rating_count} تقييم`}>
              <Icon name="star-fill" className="h-3.5 w-3.5 text-amber-400" />
              <b className="text-neutral-700">{Number(p.rating_avg).toFixed(1)}</b> ({p.rating_count})
            </div>
          )}
          <div className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-1.5">
            <span className="font-semibold text-accent">{formatSAR(p.price_halalas)}</span>
            {discount > 0 && <s className="text-xs text-neutral-400">{formatSAR(p.compare_at_halalas!)}</s>}
          </div>
        </div>
      </Link>
      <AddToCart productId={p.id} name={p.name} inStock={p.in_stock} />
      {!compact && <div className="absolute start-3 top-3 z-10"><WishlistButton productId={p.id} /></div>}
    </Tilt>
  );
}
