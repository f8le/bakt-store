'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { nextDir } from '@/lib/rail';

const Chevron = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
const EVERY = 3500;   // بين كل حركة تلقائية
const REST = 6000;    // توقف بعد لمس العميل للصف

/**
 * صف أفقي يُسحب يمينًا ويسارًا (snap) مع زرّي تنقّل، ويتحرك وحده بطاقة بطاقة إن كان auto.
 * الحركة تتوقف عند اللمس أو مرور المؤشر أو التنقل بالكيبورد، وخارج الشاشة، ومع «تقليل الحركة» في الجهاز.
 * RTL: التالي نحو اليسار (scrollLeft سالب في المتصفحات الحديثة).
 */
export default function Rail({ id, title, href, auto = false, gap, children }: { id: string; title: string; href?: string; auto?: boolean; gap: string; children: React.ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const restUntil = useRef(0);
  const [edge, setEdge] = useState({ start: true, end: true });
  const rest = () => { restUntil.current = Date.now() + REST; };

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

  useEffect(() => {
    const el = track.current, box = root.current;
    if (!auto || !el || !box) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false, hover = false, dir: 1 | -1 = 1;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.4 });
    io.observe(el);
    const enter = (e: PointerEvent) => { if (e.pointerType === 'mouse') hover = true; };
    const leave = () => { hover = false; };
    box.addEventListener('pointerenter', enter);
    box.addEventListener('pointerleave', leave);
    const touched = ['touchstart', 'touchmove', 'touchend', 'wheel'] as const;
    touched.forEach((t) => el.addEventListener(t, rest, { passive: true }));
    const timer = setInterval(() => {
      if (!visible || hover || reduce.matches || document.hidden || Date.now() < restUntil.current || box.querySelector(':focus-visible')) return;
      const d = nextDir({ x: Math.abs(el.scrollLeft), max: el.scrollWidth - el.clientWidth, dir });
      const [a, b] = el.children;
      if (!d || !a || !b) return;
      dir = d;
      const step = Math.abs(b.getBoundingClientRect().left - a.getBoundingClientRect().left);
      el.scrollBy({ left: -dir * step, behavior: 'smooth' });
    }, EVERY);
    return () => {
      clearInterval(timer); io.disconnect();
      box.removeEventListener('pointerenter', enter); box.removeEventListener('pointerleave', leave);
      touched.forEach((t) => el.removeEventListener(t, rest));
    };
  }, [auto]);

  // خطوة الأسهم = عرض الصف المرئي تقريبًا
  const go = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    rest();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: -dir * el.clientWidth * 0.9, behavior: reduce ? 'auto' : 'smooth' });
  };

  const arrow = 'step h-10 w-10 rail-arrow disabled:pointer-events-none disabled:opacity-40';
  return (
    <section ref={root} aria-labelledby={`row-${id}`}>
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 id={`row-${id}`} className="min-w-0 truncate text-xl font-bold">{title}</h2>
        <div className="flex shrink-0 items-center gap-1.5">
          {href && <Link href={href} className="me-3 text-sm text-neutral-600 hover:text-accent">عرض الكل</Link>}
          <button type="button" onClick={() => go(-1)} disabled={edge.start} aria-label={`السابق في ${title}`} className={arrow}><Chevron d="M9 6l6 6-6 6" /></button>
          <button type="button" onClick={() => go(1)} disabled={edge.end} aria-label={`التالي في ${title}`} className={arrow}><Chevron d="M15 6l-6 6 6 6" /></button>
        </div>
      </div>
      <div ref={track} className={`no-scrollbar -mx-4 flex snap-x snap-mandatory overflow-x-auto scroll-px-4 px-4 pb-1 sm:mx-0 sm:scroll-px-0 sm:px-0 ${gap}`}>
        {children}
      </div>
    </section>
  );
}
