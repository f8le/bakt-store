'use client';
import { useEffect, useRef, useState } from 'react';

// حاوية البطل: توهج بنفسجي يتحرك ببطء، وParallax خفيف عند تحريك المؤشر (للأجهزة ذات الفأرة فقط)،
// وتتوقف الحركة خارج الشاشة وعند تفضيل تقليل الحركة.
export default function Hero({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setPaused(!e.isIntersecting));
    io.observe(el);
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--px', String(((e.clientX - r.left) / r.width - 0.5) * 2));
        el.style.setProperty('--py', String(((e.clientY - r.top) / r.height - 0.5) * 2));
      });
    };
    const leave = () => { el.style.setProperty('--px', '0'); el.style.setProperty('--py', '0'); };
    if (fine && !reduce) { el.addEventListener('pointermove', move, { passive: true }); el.addEventListener('pointerleave', leave); }
    return () => { io.disconnect(); cancelAnimationFrame(raf); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, []);

  return (
    <section ref={ref} className={`hero ${className}`} data-paused={paused ? 'true' : 'false'}>
      <div className="hero-glow" aria-hidden="true"><i className="g1" /><i className="g2" /></div>
      {children}
    </section>
  );
}
