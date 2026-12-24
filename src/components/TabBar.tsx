'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import CartLink from './CartLink';
import Icon from './Icon';
import { WishlistLink } from './WishlistButton';

const tabClass = (on: boolean) => `relative grid h-12 w-12 place-items-center rounded-xl transition ${on ? 'text-accent' : 'text-neutral-600 hover:text-neutral-900'}`;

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
          <Icon name="storefront" tint={on('/products')} className="h-[26px] w-[26px]" />
        </Link>
        <CartLink className={tabClass(on('/cart'))} current={cur('/cart')} />
        <Link href="/" aria-label="الرئيسية" title="الرئيسية" aria-current={cur('/')} className={tabClass(on('/'))}>
          <Icon name="house" tint={on('/')} className="h-7 w-7" />
        </Link>
        <WishlistLink className={tabClass(on('/wishlist'))} current={cur('/wishlist')} />
        <Link href="/account" aria-label="حسابي" title="حسابي" aria-current={cur('/account')} className={tabClass(account)}>
          <Icon name="user" tint={account} className="h-[26px] w-[26px]" />
        </Link>
      </div>
    </nav>
  );
}
