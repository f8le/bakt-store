'use client';
import { useState } from 'react';

/** معرض صفحة المنتج: صورة كبيرة + مصغّرات للتنقل */
export default function ProductGallery({ images, name }: { images: string[]; name: string }) {
  const [i, setI] = useState(0);
  if (images.length === 0) return (
    <div className="card flex aspect-square items-center justify-center bg-gradient-to-br from-brand/10 to-brand/30 text-8xl font-bold text-brand/40">{name.slice(0, 1)}</div>
  );
  const cur = images[Math.min(i, images.length - 1)];
  return (
    <div className="space-y-2">
      <div className="card relative aspect-square overflow-hidden">
        <img src={cur} alt={name} className="h-full w-full object-cover" />
        {images.length > 1 && <>
          <button type="button" aria-label="الصورة السابقة" onClick={() => setI((i - 1 + images.length) % images.length)}
            className="absolute start-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-surface/80 shadow backdrop-blur">›</button>
          <button type="button" aria-label="الصورة التالية" onClick={() => setI((i + 1) % images.length)}
            className="absolute end-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-surface/80 shadow backdrop-blur">‹</button>
          <span className="absolute bottom-2 start-2 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white">{i + 1} / {images.length}</span>
        </>}
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((src, k) => (
            <button key={src + k} type="button" onClick={() => setI(k)} aria-label={`الصورة ${k + 1}`} aria-current={k === i}
              className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition ${k === i ? 'border-brand' : 'border-transparent opacity-70 hover:opacity-100'}`}>
              <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
