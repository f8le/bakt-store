import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import { notFound } from 'next/navigation';
import { SITE } from '@/lib/site';
import { featureList, getProduct } from '@/lib/storefront';
import { formatSAR, TYPE_LABELS } from '@/lib/format';
import BuyButton from '@/components/BuyButton';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug: string }> };
const i = (n: number) => ({ '--i': n }) as CSSProperties;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  if (!p) return { title: 'المنتج غير موجود', robots: { index: false } };
  const desc = (p.description ?? SITE.tagline).slice(0, 160);
  return { title: p.name, description: desc, alternates: { canonical: `/products/${p.slug}` },
    openGraph: { title: p.name, description: desc, type: 'website', images: p.image_url ? [p.image_url] : undefined } };
}

export default async function ProductPage({ params }: Props) {
  const p = await getProduct((await params).slug);
  if (!p) notFound();
  const features = featureList(p.features);
  const ld = {
    '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.description ?? undefined, image: p.image_url ?? undefined,
    brand: { '@type': 'Brand', name: SITE.nameAr },
    offers: { '@type': 'Offer', priceCurrency: 'SAR', price: (p.price_halalas / 100).toFixed(2), url: `${SITE.url}/products/${p.slug}`,
      availability: p.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' },
  };
  return (
    <div className="grid gap-6 md:grid-cols-2 md:gap-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <div className="card anim-scale aspect-square overflow-hidden bg-gradient-to-br from-brand/20 to-glow/10">
        {p.image_url
          ? <img src={p.image_url} alt={p.name} className="h-full w-full object-cover" />
          : <div className="flex h-full items-center justify-center text-8xl font-bold text-glow/40" aria-hidden="true">{p.name.slice(0, 1)}</div>}
      </div>
      <div className="space-y-4">
        <h1 className="anim-rise text-2xl font-bold md:text-3xl" style={i(1)}>{p.name}</h1>
        <div className="anim-rise flex flex-wrap items-center gap-2 text-sm text-ink-2" style={i(2)}>
          <span>{[TYPE_LABELS[p.product_type], p.duration].filter(Boolean).join(' • ')}</span>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${p.in_stock ? 'bg-green-500/10 text-green-400' : 'bg-white/10 text-ink-2'}`}>
            <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {p.in_stock ? <path d="M5 12.5l4.5 4.5L19 7.5" /> : <path d="M7 7l10 10M17 7L7 17" />}</svg>
            {p.in_stock ? 'متوفر' : 'غير متوفر حاليًا'}
          </span>
        </div>
        <div className="anim-rise flex items-baseline gap-3" style={i(3)}>
          <span className="text-3xl font-bold">{formatSAR(p.price_halalas)}</span>
          {p.compare_at_halalas && p.compare_at_halalas > p.price_halalas && <s className="text-ink-3">{formatSAR(p.compare_at_halalas)}</s>}
        </div>
        {p.description && <p className="anim-rise whitespace-pre-wrap leading-7 text-ink-2" style={i(4)}>{p.description}</p>}
        {features.length > 0 && <ul className="anim-rise list-inside list-disc space-y-1 text-ink-2" style={i(5)}>{features.map((f) => <li key={f}>{f}</li>)}</ul>}
        <div className="anim-rise" style={i(6)}><BuyButton productId={p.id} slug={p.slug} inStock={p.in_stock} unitHalalas={p.price_halalas} /></div>
        <p className="anim-fade text-xs text-ink-2" style={i(7)}>يُسلَّم المنتج تلقائيًا في حسابك بعد تأكيد الدفع. راجع <a href="/refund" className="text-link underline">سياسة الاسترجاع</a> قبل الشراء.</p>
      </div>
    </div>
  );
}
