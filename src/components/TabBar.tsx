'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import CartLink from './CartLink';
import { WishlistLink } from './WishlistButton';

const tabClass = (on: boolean) => `relative grid h-12 w-12 place-items-center rounded-xl transition ${on ? 'text-accent' : 'text-neutral-600 hover:text-neutral-900'}`;
const svg = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;

/** شريط التنقل السفلي: المتجر، السلة، الرئيسية، المفضلة، حسابي */
export default function TabBar() {
  const path = usePathname();
  const on = (p: string) => (p === '/' ? path === '/' : path === p || path.startsWith(`${p}/`));
  const cur = (p: string) => (on(p) ? 'page' as const : undefined);
  const account = ['/account', '/orders', '/admin', '/login', '/signup'].some(on);
  return (
    <nav aria-label="التنقل الرئيسي" className="tabbar fixed inset-x-0 bottom-0 z-[35] border-t border-neutral-200 bg-surface">
      <div className="mx-auto flex h-14 max-w-lg items-center justify-between px-3">
        <Link href="/products" aria-label="المتجر" title="المتجر" aria-current={cur('/products')} className={tabClass(on('/products'))}>
          <svg {...svg} className="h-6 w-6"><path d="M4 4h16l1.5 5a2.4 2.4 0 0 1-4.7.6 2.4 2.4 0 0 1-4.8 0 2.4 2.4 0 0 1-4.8 0A2.4 2.4 0 0 1 2.5 9zM4.5 12v8h15v-8M9.5 20v-5h5v5" /></svg>
        </Link>
        <CartLink className={tabClass(on('/cart'))} current={cur('/cart')} />
        <Link href="/" aria-label="الرئيسية" title="الرئيسية" aria-current={cur('/')} className={tabClass(on('/'))}>
          <svg {...svg} className="h-7 w-7"><path d="m3 11 9-8 9 8M5.5 9.5V20h4.5v-6h4v6h4.5V9.5" /></svg>
        </Link>
        <WishlistLink className={tabClass(on('/wishlist'))} current={cur('/wishlist')} />
        <Link href="/account" aria-label="حسابي" title="حسابي" aria-current={cur('/account')} className={tabClass(account)}>
          <svg {...svg} className="h-6 w-6"><circle cx="12" cy="8" r="4" /><path d="M4.5 21a7.5 7.5 0 0 1 15 0" /></svg>
        </Link>
      </div>
    </nav>
  );
}
