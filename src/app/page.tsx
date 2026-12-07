import Link from 'next/link';
import { SITE } from '@/lib/site';
import { listCategories, listProducts, listSlides, type Product } from '@/lib/storefront';
import ProductCard from '@/components/ProductCard';
import HeroSlider from '@/components/HeroSlider';
import { getSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic'; // المخزون يجب أن يكون دقيقًا

const features: [string, string, string][] = [
  ['تسليم تلقائي', 'يصلك منتجك في حسابك فور تأكيد الدفع', 'M13 2 3 14h9l-1 8 10-12h-9l1-8z'],
  ['دفع آمن', 'عبر بوابة دفع مرخّصة، ولا نخزّن بيانات بطاقتك', 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'],
  ['دعم مباشر', 'عبر واتساب أو البريد الإلكتروني', 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'],
];

export default async function Home() {
  const [products, slides, settings, categories] = await Promise.all([listProducts({ limit: 200 }), listSlides(), getSettings(), listCategories()]);
  // صف لكل قسم ظاهر فيه منتجات، ثم «منتجات أخرى» لما بلا قسم
  const byCat = new Map<string, Product[]>();
  for (const p of products) { const k = p.category_id ?? ''; byCat.set(k, [...(byCat.get(k) ?? []), p]); }
  const rows = categories.filter((c) => byCat.has(c.id)).map((c) => ({ key: c.id, title: c.name, href: `/products?c=${c.slug}`, items: byCat.get(c.id)! }));
  const others = products.filter((p) => !p.category_id || !categories.some((c) => c.id === p.category_id));
  if (rows.length && others.length) rows.push({ key: 'other', title: 'منتجات أخرى', href: '/products', items: others });
  return (
    <div className="space-y-10">
      {/* البانر: شرائح من لوحة الإدارة، وإن لم توجد يظهر البانر الافتراضي */}
      {slides.length > 0 ? <><h1 className="sr-only">{SITE.nameAr} | {SITE.nameEn}</h1><HeroSlider slides={slides} /></> : (
      <section className="relative isolate overflow-hidden rounded-3xl border border-transparent bg-[#07110b] dark:border-brand/20 p-8 text-white md:p-14">
        {/* توهج نيون خلفي + شبكة خفيفة */}
        <div aria-hidden className="pointer-events-none absolute -top-24 start-1/4 h-72 w-72 rounded-full bg-brand/30 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 end-0 h-80 w-80 rounded-full bg-brand/15 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:32px_32px]" />
        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-xs font-medium text-brand">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" /> تسليم فوري على مدار الساعة
          </span>
          <h1 className="mt-5 text-4xl font-bold leading-tight md:text-6xl">
            {SITE.nameAr} <span className="text-brand [text-shadow:0_0_32px_rgb(43_240_122/0.5)]">{SITE.nameEn}</span>
          </h1>
          <p className="mt-4 max-w-xl text-lg text-white/70">{settings.tagline}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/products" className="btn">تصفّح المنتجات</Link>
            <Link href="/faq" className="inline-flex items-center rounded-xl border border-white/20 px-5 py-3 font-semibold transition hover:bg-white/10">كيف أشتري؟</Link>
          </div>
        </div>
      </section>
      )}

      {categories.length > 0 && (
        <section aria-labelledby="cats-title">
          <h2 id="cats-title" className="mb-4 text-2xl font-bold">الأقسام</h2>
          {/* جوال: تمرير أفقي، كمبيوتر: شبكة */}
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 md:grid-cols-4 lg:grid-cols-6">
            {categories.map((c) => (
              <Link key={c.id} href={`/products?c=${c.slug}`} className="card group w-28 shrink-0 snap-start overflow-hidden transition hover:-translate-y-0.5 hover:border-brand/60 sm:w-auto">
                <div className="aspect-square overflow-hidden bg-gradient-to-br from-brand/10 to-brand/30">
                  {c.image_url ? <img src={c.image_url} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                    : <div className="grid h-full place-items-center text-3xl font-bold text-brand/60">{c.name.slice(0, 1)}</div>}
                </div>
                <div className="truncate p-2 text-center text-sm font-semibold group-hover:text-accent">{c.name}</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {rows.length > 0 ? rows.map((r) => (
        <section key={r.key} aria-labelledby={`row-${r.key}`}>
          <div className="mb-4 flex items-end justify-between gap-3">
            <h2 id={`row-${r.key}`} className="text-2xl font-bold">{r.title}</h2>
            <Link href={r.href} className="shrink-0 text-sm font-medium text-accent hover:underline">عرض الكل ←</Link>
          </div>
          {/* حتى 4 في الجوال و8 في الكمبيوتر */}
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {r.items.slice(0, 8).map((p, i) => <div key={p.id} className={i >= 4 ? 'hidden md:block' : ''}><ProductCard p={p} /></div>)}
          </div>
        </section>
      )) : (
        <section>
          <div className="mb-4 flex items-end justify-between">
            <h2 className="text-2xl font-bold">المنتجات</h2>
            <Link href="/products" className="text-sm font-medium text-accent hover:underline">عرض الكل ←</Link>
          </div>
          {products.length === 0
            ? <p className="card p-10 text-center text-neutral-500">لا توجد منتجات حاليًا، عُد قريبًا.</p>
            : <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{products.slice(0, 12).map((p) => <ProductCard key={p.id} p={p} />)}</div>}
        </section>
      )}
      <section className="grid gap-3 sm:grid-cols-3">
        {features.map(([t, d, icon]) => (
          <div key={t} className="card flex items-start gap-3 p-5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand/15 text-accent">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d={icon} /></svg>
            </span>
            <div><div className="font-bold">{t}</div><div className="mt-1 text-sm text-neutral-500">{d}</div></div>
          </div>
        ))}
      </section>

    </div>
  );
}
