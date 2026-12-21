'use client';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { useCart } from './CartProvider';
import { CART_ADDED_EVENT, motionOK, pop } from './motion';

export default function CartLink() {
  const { count } = useCart();
  const icon = useRef<SVGSVGElement>(null);
  const badge = useRef<HTMLSpanElement>(null);
  // عند إضافة منتج: السلة تهتز والعدّاد يقفز
  useEffect(() => {
    const onAdd = () => {
      if (!motionOK()) return;
      icon.current?.animate([{ rotate: '0deg' }, { rotate: '-14deg' }, { rotate: '10deg' }, { rotate: '-6deg' }, { rotate: '0deg' }], { duration: 520, easing: 'ease-out' });
      requestAnimationFrame(() => pop(badge.current, 1.45, 520));
    };
    window.addEventListener(CART_ADDED_EVENT, onAdd);
    return () => window.removeEventListener(CART_ADDED_EVENT, onAdd);
  }, []);
  return (
    <Link href="/cart" aria-label={`السلة (${count})`} title="السلة"
      className="relative grid h-9 w-9 place-items-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900">
      <svg ref={icon} viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 7h15l-1.5 8.5a2 2 0 0 1-2 1.5H9a2 2 0 0 1-2-1.6L5 3H2" /><circle cx="9.5" cy="20.5" r="1" /><circle cx="17.5" cy="20.5" r="1" />
      </svg>
      {count > 0 && <span ref={badge} className="absolute -end-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-brand-ink">{count}</span>}
    </Link>
  );
}
