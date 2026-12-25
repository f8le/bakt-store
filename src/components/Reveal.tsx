'use client';
import { useEffect, useRef } from 'react';
import { motionOK } from './motion';

/**
 * ظهور مع النزول (GSAP ScrollTrigger): العناصر المعلّمة بـ data-reveal تطلع بالتتابع حين تصل لها الشاشة، مرة واحدة.
 * نخفي فقط ما هو تحت الشاشة وبعد تحميل المكتبة: لا وميض، وإن تعذّر تحميلها يبقى كل شيء ظاهرًا.
 * data-reveal يوضع على غلاف بلا transition حتى لا تتعارض حركة CSS مع GSAP.
 */
export default function Reveal({ className, children }: { className?: string; children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!motionOK()) return;
    let ctx: gsap.Context | undefined, gone = false;
    Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (gone || !root.current) return;
      gsap.registerPlugin(ScrollTrigger);
      ctx = gsap.context(() => {
        const below = [...root.current!.querySelectorAll<HTMLElement>('[data-reveal]')].filter((el) => el.getBoundingClientRect().top > window.innerHeight);
        if (!below.length) return;
        gsap.set(below, { opacity: 0, y: 18 });
        ScrollTrigger.batch(below, {
          start: 'clamp(top 92%)', once: true,
          onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out', stagger: 0.06, overwrite: true, clearProps: 'opacity,transform' }),
        });
      }, root);
    }).catch(() => {});
    return () => { gone = true; ctx?.revert(); };
  }, []);
  return <div ref={root} className={className}>{children}</div>;
}
