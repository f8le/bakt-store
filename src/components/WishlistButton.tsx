'use client';
import Icon from '@/components/Icon';
import type React from 'react';
import Link from 'next/link';
import { useWishlist } from './WishlistProvider';
import { heartBurst, pop } from './motion';

const Heart = ({ filled, tint, className }: { filled: boolean; tint?: boolean; className: string }) => <Icon name={filled ? 'heart-fill' : 'heart'} tint={tint} className={className} />;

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

/** رابط المفضلة في الشريط السفلي مع العدد */
export function WishlistLink({ className, current }: { className: string; current?: 'page' }) {
  const { ids } = useWishlist();
  return (
    <Link href="/wishlist" aria-label={`المفضلة (${ids.length})`} title="المفضلة"
      aria-current={current} className={className}>
      <Heart filled={false} tint={!!current} className="h-[26px] w-[26px]" />
      {ids.length > 0 && <span className="absolute end-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-brand-ink">{ids.length}</span>}
    </Link>
  );
}
