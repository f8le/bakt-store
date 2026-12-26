'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { usePending } from '@/lib/pending-nav';
import BarIcon from './BarIcon';
import CartLink from './CartLink';
import PressArea from './PressArea';
import { WishlistLink } from './WishlistButton';

const tabClass = (on: boolean) => `relative grid h-10 w-14 place-items-center rounded-full transition ${on ? 'bg-brand/20 text-accent' : 'text-neutral-600 hover:text-neutral-900'}`;

/** شريط التنقل السفلي: المتجر، السلة، الرئيسية، المفضلة، حسابي */
export default function TabBar() {
  const path = usePathname();
  // الكبسولة تنتقل للوجهة لحظة الضغط، لا بعد رد الخادم
  const shown = usePending(path) ?? path;
  const at = (path: string, p: string) => (p === '/' ? path === '/' : path === p || path.startsWith(`${p}/`));
  const on = (p: string) => at(shown, p);
  const cur = (p: string) => (at(path, p) ? 'page' as const : undefined);
  const account = ['/account', '/orders', '/admin', '/login', '/signup'].some(on);
  return (
    <nav aria-label="التنقل الرئيسي" className="tabbar fixed inset-x-0 bottom-0 z-[35] border-t border-neutral-200 bg-surface">
      <PressArea className="mx-auto flex h-14 max-w-lg items-center justify-between px-3">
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
      </PressArea>
    </nav>
  );
}
