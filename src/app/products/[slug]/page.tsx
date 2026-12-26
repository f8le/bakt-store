import Icon from '@/components/Icon';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSettings } from '@/lib/settings';
import { guideReady } from '@/lib/store-content';
import { SITE } from '@/lib/site';
import { featureList, getProduct } from '@/lib/storefront';
import { formatSAR, TYPE_LABELS } from '@/lib/format';
import WishlistButton from '@/components/WishlistButton';
import ProductReviews from '@/components/ProductReviews';
import Stars from '@/components/Stars';
import ProductGallery from '@/components/ProductGallery';
import BuyButton from '@/components/BuyButton';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  if (!p) return { title: 'المنتج غير موجود', robots: { index: false } };
  const desc = (p.description ?? SITE.tagline).slice(0, 160);
  return {
    title: p.name, description: desc, alternates: { canonical: `/products/${p.slug}` },
    openGraph: { title: p.name, description: desc, type: 'website', images: p.image_url ? [p.image_url] : undefined },
  };
}

export default async function ProductPage({ params }: Props) {
  const p = await getProduct((await params).slug);
  if (!p) notFound();
  const { guide } = await getSettings();
  const showGuide = guideReady(guide) && guide.product_ids.includes(p.id);
  const features = featureList(p.features);
  const gallery = [p.image_url, ...(p.images ?? [])].filter((x): x is string => !!x);
  const ld = {
    '@context': 'https://schema.org', '@type': 'Product', name: p.name, description: p.description ?? undefined,
    image: gallery.length ? gallery : undefined, brand: { '@type': 'Brand', name: SITE.nameAr },
    offers: { '@type': 'Offer', priceCurrency: 'SAR', price: (p.price_halalas / 100).toFixed(2), url: `${SITE.url}/products/${p.slug}`,
      availability: !p.in_stock ? 'https://schema.org/OutOfStock' : p.has_stock ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder' },
    aggregateRating: p.rating_count > 0 ? { '@type': 'AggregateRating', ratingValue: Number(p.rating_avg), reviewCount: p.rating_count } : undefined,
  };
  return (
    <div className="space-y-12">
    <div className="grid gap-6 md:grid-cols-2">
      {/* escape لمنع كسر وسم script من بيانات المنتج */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <ProductGallery images={gallery} name={p.name} />
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">{p.name}</h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-neutral-500">
          <span>{[TYPE_LABELS[p.product_type], p.duration].filter(Boolean).join(' • ')}</span>
          {p.rating_count > 0 && <a href="#reviews" className="flex items-center gap-1.5 hover:text-accent"><Stars value={Number(p.rating_avg)} /> {Number(p.rating_avg).toFixed(1)} ({p.rating_count})</a>}
        </div>
        <div className="flex items-baseline gap-3">
          <span className="text-3xl font-bold">{formatSAR(p.price_halalas)}</span>
          {p.compare_at_halalas && p.compare_at_halalas > p.price_halalas && <s className="text-neutral-400">{formatSAR(p.compare_at_halalas)}</s>}
        </div>
        <BuyButton productId={p.id} slug={p.slug} inStock={p.in_stock} name={p.name} price={formatSAR(p.price_halalas)}
          compareAt={p.compare_at_halalas && p.compare_at_halalas > p.price_halalas ? formatSAR(p.compare_at_halalas) : null} />
        {p.in_stock && !p.has_stock && (
          <p className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900"><Icon name="package" tint className="me-1 inline h-5 w-5 align-text-bottom" /> <b>يُسلَّم {p.backorder_eta}</b> بعد الدفع. سيصلك إشعار عند جاهزيته ويظهر في حسابك ضمن «منتجاتي».</p>
        )}
        <WishlistButton productId={p.id} variant="full" />
        <p className="text-xs text-neutral-500">{p.has_stock ? 'يُسلَّم المنتج تلقائيًا في حسابك بعد تأكيد الدفع.' : 'يظهر المنتج في حسابك فور تجهيزه.'} راجع <a href="/refund" className="text-accent underline">سياسة الاسترجاع</a> قبل الشراء.</p>
        {showGuide && (
          <Link href="/activation" className="card flex items-center gap-3 border-brand/40 p-4 font-semibold transition hover:border-brand">
            <Icon name="book-open" className="h-6 w-6 text-accent" /><span className="min-w-0 flex-1">{guide.title}</span><Icon name="caret-left" className="h-4 w-4 text-neutral-500" />
          </Link>
        )}
        {(p.description || features.length > 0) && (
          <section className="space-y-3 border-t border-neutral-200 pt-5">
            <h2 className="text-lg font-bold">وصف المنتج</h2>
            {p.description && <p className="whitespace-pre-wrap break-words leading-7 text-neutral-700">{p.description}</p>}
            {features.length > 0 && <ul className="list-inside list-disc space-y-1 text-neutral-700">{features.map((f) => <li key={f}>{f}</li>)}</ul>}
          </section>
        )}
      </div>
    </div>
    <ProductReviews p={p} />
    </div>
  );
}
