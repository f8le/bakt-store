'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { PublicSlide } from '@/lib/storefront';

const INTERVAL = 6000;

/** سلايدر البانر العلوي: يتبدل تلقائيًا (يتوقف عند المرور بالمؤشر أو اللمس)، مع أسهم ونقاط وسحب باللمس */
export default function HeroSlider({ slides }: { slides: PublicSlide[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const n = slides.length;
  const go = (k: number) => setI(((k % n) + n) % n);

  const [reduce, setReduce] = useState(false);
  useEffect(() => { setReduce(window.matchMedia('(prefers-reduced-motion: reduce)').matches); }, []);
  // مؤقت لكل شريحة (لا setInterval) حتى يتزامن امتلاء النقطة مع الانتقال، ويبدأ من جديد عند التنقل اليدوي
  useEffect(() => {
    if (n < 2 || paused || reduce) return;
    const t = setTimeout(() => setI((x) => (x + 1) % n), INTERVAL);
    return () => clearTimeout(t);
  }, [n, paused, reduce, i]);

  return (
    <section aria-roledescription="carousel" aria-label="العروض"
      className="full-bleed relative isolate -mt-8 overflow-hidden bg-[#07110b] text-white"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; setPaused(true); }}
      onTouchEnd={(e) => {
        const dx = touchX.current === null ? 0 : e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 40) go(i + (dx > 0 ? 1 : -1));           // RTL: السحب لليمين = التالي
        touchX.current = null; setPaused(false);
      }}>
      <div className="grid">
        {slides.map((s, k) => (
          <div key={s.id} aria-hidden={k !== i} role="group" aria-roledescription="slide" aria-label={`${k + 1} من ${n}`}
            className={`col-start-1 row-start-1 transition-opacity duration-700 ${k === i ? 'opacity-100' : 'pointer-events-none opacity-0'}`}>
            {s.image_url ? (
              <>
                <img src={s.image_url} alt="" loading={k === 0 ? 'eager' : 'lazy'} className="absolute inset-0 -z-10 h-full w-full object-cover" />
                {/* تعتيم ليبقى النص مقروءًا على أي صورة (لا تعتيم إن كان النص مخفيًا) */}
                {s.show_text !== false && <div aria-hidden className={`absolute inset-0 -z-10 ${s.text_align === 'start' ? 'bg-gradient-to-l from-black/80 via-black/50 to-black/10' : 'bg-gradient-to-t from-black/70 via-black/35 to-black/20'}`} />}
              </>
            ) : (
              <>
                <div aria-hidden className="pointer-events-none absolute -top-24 start-1/4 -z-10 h-72 w-72 rounded-full bg-brand/30 blur-3xl" />
                <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:32px_32px]" />
              </>
            )}
            <div className={`mx-auto flex min-h-[260px] max-w-6xl flex-col justify-center px-6 py-10 sm:min-h-[340px] md:min-h-[440px] md:px-10 ${s.text_align === 'start' ? '' : 'items-center text-center'} ${s.show_text === false ? 'invisible' : ''}`}>
              {s.badge && (
                <span className="inline-flex w-fit items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-xs font-medium text-brand backdrop-blur">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" /> {s.badge}
                </span>
              )}
              <h2 className="mt-4 max-w-2xl text-3xl font-bold leading-tight drop-shadow md:text-5xl">{s.title}</h2>
              {s.subtitle && <p className="mt-3 max-w-xl whitespace-pre-line text-base text-white/80 md:text-lg">{s.subtitle}</p>}
              {s.button_text && s.button_link && (
                <div className="mt-7">
                  {s.button_link.startsWith('/')
                    ? <Link href={s.button_link} tabIndex={k === i ? 0 : -1} className="btn">{s.button_text}</Link>
                    : <a href={s.button_link} target="_blank" rel="noopener noreferrer" tabIndex={k === i ? 0 : -1} className="btn">{s.button_text}</a>}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {n > 1 && <>
        <button type="button" aria-label="الشريحة السابقة" onClick={() => go(i - 1)}
          className="absolute start-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-xl backdrop-blur transition hover:bg-black/60 md:grid">›</button>
        <button type="button" aria-label="الشريحة التالية" onClick={() => go(i + 1)}
          className="absolute end-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-xl backdrop-blur transition hover:bg-black/60 md:grid">‹</button>
        <div className="absolute inset-x-0 bottom-4 flex justify-center gap-2">
          {slides.map((s, k) => (
            // Tide Progress: النقطة الحالية تتمدد وتمتلئ بلون المتجر خلال مدة الشريحة
            <button key={k === i ? `${s.id}-${i}-${paused}` : s.id} type="button" aria-label={`الشريحة ${k + 1}`} aria-current={k === i} onClick={() => go(k)}
              data-static={paused || reduce || undefined} style={{ ['--dur' as string]: `${INTERVAL}ms` }}
              className={`slide-dot ${k === i ? 'w-8' : 'w-2 hover:bg-white/70'}`}><i /></button>
          ))}
        </div>
      </>}
    </section>
  );
}
