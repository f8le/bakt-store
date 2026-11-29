import Link from 'next/link';
import { formatSAR, TYPE_LABELS } from '@/lib/format';
import type { Product } from '@/lib/storefront';
import Reveal from '@/components/motion/Reveal';

export default function ProductCard({ p, index = 0 }: { p: Product; index?: number }) {
  const discount = p.compare_at_halalas && p.compare_at_halalas > p.price_halalas ? Math.round((1 - p.price_halalas / p.compare_at_halalas) * 100) : 0;
  return (
    <Reveal index={index} className="h-full">
      <Link href={`/products/${p.slug}`} className="card card-lift group flex h-full flex-col overflow-hidden">
        <div className="relative aspect-square overflow-hidden bg-gradient-to-br from-brand/20 to-glow/10">
          {p.image_url
            ? <img src={p.image_url} alt={p.name} loading="lazy" decoding="async" className="zoom h-full w-full object-cover" />
            : <div className="zoom flex h-full items-center justify-center text-5xl font-bold text-glow/40" aria-hidden="true">{p.name.slice(0, 1)}</div>}
          {discount > 0 && <span className="absolute start-2 top-2 rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">-{discount}%</span>}
          {!p.in_stock && <div className="absolute inset-0 grid place-items-center bg-canvas/75 text-sm font-bold">غير متوفر</div>}
        </div>
        <div className="flex flex-1 flex-col gap-1 p-3">
          <div className="line-clamp-2 font-semibold transition-colors group-hover:text-link">{p.name}</div>
          <div className="text-xs text-ink-2">{[TYPE_LABELS[p.product_type], p.duration].filter(Boolean).join(' • ')}</div>
          <div className="mt-auto flex flex-wrap items-baseline gap-x-2 gap-y-0.5 pt-2">
            <span className="font-bold">{formatSAR(p.price_halalas)}</span>
            {discount > 0 && <s className="text-xs text-ink-3">{formatSAR(p.compare_at_halalas!)}</s>}
          </div>
        </div>
      </Link>
    </Reveal>
  );
}
