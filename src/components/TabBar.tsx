'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import BarIcon from './BarIcon';
import CartLink from './CartLink';
import { WishlistLink } from './WishlistButton';

const tabClass = (on: boolean) => `relative grid h-10 w-14 place-items-center rounded-full transition ${on ? 'bg-brand/20 text-accent' : 'text-neutral-600 hover:text-neutral-900'}`;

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
          <BarIcon name="store" />
        </Link>
        <CartLink className={tabClass(on('/cart'))} current={cur('/cart')} />
        <Link href="/" aria-label="الرئيسية" title="الرئيسية" aria-current={cur('/')} className={tabClass(on('/'))}>
          <BarIcon name="house" />
        </Link>
        <WishlistLink className={tabClass(on('/wishlist'))} current={cur('/wishlist')} />
        <Link href="/account" aria-label="حسابي" title="حسابي" aria-current={cur('/account')} className={tabClass(account)}>
          <BarIcon name="user" />
        </Link>
      </div>
    </nav>
  );
}
