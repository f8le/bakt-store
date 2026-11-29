import Link from 'next/link';
import type { CSSProperties } from 'react';
import { SITE } from '@/lib/site';
import { listProducts } from '@/lib/storefront';
import ProductCard from '@/components/ProductCard';
import Hero from '@/components/motion/Hero';
import Reveal from '@/components/motion/Reveal';
import EmptyState from '@/components/ui/EmptyState';

export const dynamic = 'force-dynamic'; // المخزون يجب أن يكون دقيقًا

const i = (n: number) => ({ '--i': n }) as CSSProperties;
const FEATURES = [
  { t: 'تسليم تلقائي', d: 'يصلك منتجك في حسابك فور تأكيد الدفع', p: 'M13 2L4 14h7l-1 8 9-12h-7l1-8z' },
  { t: 'دفع آمن', d: 'عبر بوابة دفع مرخّصة، ولا نخزّن بيانات بطاقتك', p: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM9 12l2 2 4-4' },
  { t: 'دعم مباشر', d: 'عبر البريد أو ديسكورد', p: 'M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z' },
];

export default async function Home() {
  const products = await listProducts({ limit: 12 });
  return (
    <div className="space-y-10">
      <Hero className="px-6 py-14 md:px-12 md:py-20">
        <div className="max-w-2xl">
          <p className="anim-rise mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-white/5 px-3 py-1 text-xs text-ink-2" style={i(0)}>
            <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />تسليم تلقائي بعد تأكيد الدفع
          </p>
          <h1 className="anim-rise text-4xl font-bold leading-tight md:text-6xl" style={i(1)}>
            {SITE.nameAr} <span className="bg-gradient-to-l from-glow to-brand bg-clip-text text-transparent">{SITE.nameEn}</span>
          </h1>
          <p className="anim-rise mt-4 text-lg leading-8 text-ink-2" style={i(2)}>{SITE.tagline}</p>
          <div className="anim-rise mt-8 flex flex-wrap gap-3" style={i(3)}>
            <Link href="/products" className="btn">تصفّح المنتجات</Link>
            <Link href="/faq" className="btn-ghost !px-5 !py-3 text-base">كيف أشتري؟</Link>
          </div>
        </div>
      </Hero>

      <section className="grid gap-3 sm:grid-cols-3" aria-label="مزايا المتجر">
        {FEATURES.map((f, n) => (
          <Reveal key={f.t} index={n}>
            <div className="card flex h-full gap-3 p-4">
              <span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-brand/15 text-link" aria-hidden="true">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={f.p} /></svg>
              </span>
              <div><div className="font-bold">{f.t}</div><div className="mt-1 text-sm text-ink-2">{f.d}</div></div>
            </div>
          </Reveal>
        ))}
      </section>

      <section>
        <Reveal><div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-bold">المنتجات</h2><Link href="/products" className="text-sm text-link hover:underline">عرض الكل</Link></div></Reveal>
        {products.length === 0
          ? <EmptyState title="لا توجد منتجات حاليًا" text="نجهّز المنتجات، عُد قريبًا." />
          : <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{products.map((p, n) => <ProductCard key={p.id} p={p} index={n} />)}</div>}
      </section>
    </div>
  );
}
