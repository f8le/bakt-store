import Link from 'next/link';
import { SITE } from '@/lib/site';
import { userClient } from '@/lib/supabase/server';
import { currentUser } from '@/lib/auth';
import ThemeToggle from '@/components/ThemeToggle';
import { WishlistLink } from '@/components/WishlistButton';
import CartLink from '@/components/CartLink';

export default async function Header() {
  const user = await currentUser();
  const isAdmin = user ? (await (await userClient()).from('profiles').select('role').eq('id', user.id).maybeSingle()).data?.role === 'admin' : false;
  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-page/80 backdrop-blur-lg">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-lg font-bold text-brand-ink shadow-[0_0_20px_-6px_var(--color-brand)]">{SITE.nameAr.slice(0, 1)}</span>
          <span className="flex flex-col leading-none">
            <span className="text-lg font-bold">{SITE.nameAr}</span>
            <span className="text-[10px] font-medium tracking-[0.3em] text-neutral-400">{SITE.nameEn}</span>
          </span>
        </Link>
        <nav className="flex items-center gap-1 text-sm">
          <Link href="/products" className="rounded-lg px-3 py-2 font-medium hover:bg-neutral-100">المنتجات</Link>
          <Link href="/contact" className="hidden rounded-lg px-3 py-2 font-medium hover:bg-neutral-100 sm:block">الدعم</Link>
          <WishlistLink />
          <CartLink />
          <ThemeToggle />
          {user ? (
            <>
              {isAdmin && <Link href="/admin" className="btn-ghost border-accent text-accent">الإدارة</Link>}
              <Link href="/account" className="btn-ghost">حسابي</Link>
              <form action="/api/auth/signout" method="post"><button className="rounded-lg px-3 py-2 text-neutral-500 hover:bg-neutral-100">خروج</button></form>
            </>
          ) : (
            <Link href="/login" className="btn px-4 py-2 text-sm">دخول</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
