'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { Product } from '@/lib/storefront';
import ProductCard from './ProductCard';

const Chevron = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

/**
 * صف منتجات أفقي في الرئيسية: بطاقات بعرض ثابت تُسحب يمينًا ويسارًا (snap)،
 * وزرّا تنقّل بجانب «عرض الكل». RTL: التالي نحو اليسار (scrollLeft سالب في المتصفحات الحديثة).
 */
export default function ProductRow({ id, title, href, items }: { id: string; title: string; href: string; items: Product[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      const x = Math.abs(el.scrollLeft);
      setEdge({ start: x < 4, end: x > max - 4 });
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update); ro.observe(el);
    return () => { el.removeEventListener('scroll', update); ro.disconnect(); };
  }, []);

  // خطوة التمرير = عرض الصف المرئي تقريبًا (بطاقتان في الجوال)
  const go = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: -dir * el.clientWidth * 0.9, behavior: reduce ? 'auto' : 'smooth' });
  };

  const arrow = 'step grid h-10 w-10 place-items-center disabled:pointer-events-none disabled:opacity-35';
  return (
    <section aria-labelledby={`row-${id}`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id={`row-${id}`} className="text-2xl font-bold">{title}</h2>
        <div className="flex shrink-0 items-center gap-2">
          <Link href={href} className="me-1 text-sm font-medium text-accent hover:underline">عرض الكل</Link>
          {!(edge.start && edge.end) && <>
            <button type="button" onClick={() => go(-1)} disabled={edge.start} aria-label={`السابق في ${title}`} className={arrow}><Chevron d="M9 6l6 6-6 6" /></button>
            <button type="button" onClick={() => go(1)} disabled={edge.end} aria-label={`التالي في ${title}`} className={arrow}><Chevron d="M15 6l-6 6 6 6" /></button>
          </>}
        </div>
      </div>
      <div ref={track} className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 pt-1 sm:mx-0 sm:scroll-px-0 sm:px-0">
        {items.map((p) => (
          <div key={p.id} className="w-[158px] shrink-0 snap-start sm:w-[190px] lg:w-[205px]"><ProductCard p={p} /></div>
        ))}
      </div>
    </section>
  );
}
