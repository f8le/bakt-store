'use client';
import Icon from '@/components/Icon';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { useCart } from './CartProvider';
import { CART_ADDED_EVENT, pop, swing } from './motion';

export default function CartLink({ className, current }: { className: string; current?: 'page' }) {
  const { count } = useCart();
  const icon = useRef<SVGSVGElement>(null);
  const badge = useRef<HTMLSpanElement>(null);
  // عند إضافة منتج: السلة تتأرجح مثل الجرس والعدّاد ينبض
  useEffect(() => {
    const onAdd = () => {
      swing(icon.current);                              // Bell Toggle
      requestAnimationFrame(() => pop(badge.current)); // العدّاد ظهر/تغيّر بعد الإضافة
    };
    window.addEventListener(CART_ADDED_EVENT, onAdd);
    return () => window.removeEventListener(CART_ADDED_EVENT, onAdd);
  }, []);
  return (
    <Link href="/cart" aria-label={`السلة (${count})`} title="السلة"
      aria-current={current} className={className}>
      <Icon ref={icon} name="shopping-cart" tint={!!current} className="h-[26px] w-[26px] origin-[50%_15%]" />
      {count > 0 && <span ref={badge} className="absolute end-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-brand-ink">{count}</span>}
    </Link>
  );
}
