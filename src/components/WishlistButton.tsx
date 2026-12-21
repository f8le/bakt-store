'use client';
import type React from 'react';
import Link from 'next/link';
import { useWishlist } from './WishlistProvider';
import { heartBurst, pop } from './motion';

const Heart = ({ filled, className }: { filled: boolean; className: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.3 3 4.5 6.7 4.5c2.1 0 3.6 1.1 5.3 3 1.7-1.9 3.2-3 5.3-3 3.7 0 5.8 3.8 4.3 7.2C19.5 16.4 12 21 12 21z" />
  </svg>
);

/** زر القلب: variant="overlay" فوق صورة بطاقة المنتج، و"full" بجانب زر الشراء */
export default function WishlistButton({ productId, variant = 'overlay', tabIndex }: { productId: string; variant?: 'overlay' | 'full' | 'icon'; tabIndex?: number }) {
  const { has, toggle, ready, error } = useWishlist();
  const on = has(productId);
  const label = on ? 'إزالة من المفضلة' : 'إضافة للمفضلة';
  // عند الإضافة: القلب ينبض وتتطاير شرارات حوله
  const click = (e: React.MouseEvent<HTMLButtonElement>) => {
    const btn = e.currentTarget;
    toggle(productId);
    pop(btn.querySelector('svg'), !on);
    if (!on) heartBurst(btn.querySelector('svg')); // حول القلب نفسه لا حول الزر العريض
  };
  if (variant === 'full') return (
    <div className="space-y-1">
      <button type="button" onClick={click} disabled={!ready} aria-pressed={on}
        className={`btn-ghost w-full py-3 text-base ${on ? 'border-[color-mix(in_srgb,var(--color-love)_45%,transparent)] text-[var(--color-love)]' : ''}`}>
        <Heart filled={on} className="h-5 w-5" /> {on ? 'في المفضلة' : 'أضف للمفضلة'}
      </button>
      {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
    </div>
  );
  // أيقونة مربعة بحدود — للشريط الثابت أسفل صفحة المنتج
  if (variant === 'icon') return (
    <button type="button" onClick={click} disabled={!ready} aria-pressed={on} aria-label={label} title={label} tabIndex={tabIndex}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 transition ${on ? 'border-[color-mix(in_srgb,var(--color-love)_45%,transparent)] text-[var(--color-love)]' : 'border-neutral-300 text-neutral-500 hover:text-[var(--color-love)]'}`}>
      <Heart filled={on} className="h-5 w-5" />
    </button>
  );
  return (
    <button type="button" onClick={click} disabled={!ready} aria-pressed={on} aria-label={label} title={label}
      className={`grid h-9 w-9 place-items-center rounded-full bg-surface/85 shadow-sm backdrop-blur transition hover:scale-110 ${on ? 'text-[var(--color-love)]' : 'text-neutral-500 hover:text-[var(--color-love)]'}`}>
      <Heart filled={on} className="h-[18px] w-[18px]" />
    </button>
  );
}

/** رابط المفضلة في الـ Header مع العدد */
export function WishlistLink() {
  const { ids } = useWishlist();
  return (
    <Link href="/wishlist" aria-label={`المفضلة (${ids.length})`} title="المفضلة"
      className="relative grid h-9 w-9 place-items-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900">
      <Heart filled={false} className="h-5 w-5" />
      {ids.length > 0 && <span className="absolute -end-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-brand-ink">{ids.length}</span>}
    </Link>
  );
}
