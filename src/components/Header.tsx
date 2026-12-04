import Link from 'next/link';
import { SITE } from '@/lib/site';
import { userClient } from '@/lib/supabase/server';
import { currentUser } from '@/lib/auth';
import ThemeToggle from '@/components/ThemeToggle';
import { WishlistLink } from '@/components/WishlistButton';
import CartLink from '@/components/CartLink';
import Logo from '@/components/Logo';

export default async function Header() {
  const user = await currentUser();
  const isAdmin = user ? (await (await userClient()).from('profiles').select('role').eq('id', user.id).maybeSingle()).data?.role === 'admin' : false;
  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-page/80 backdrop-blur-lg">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" aria-label={`${SITE.nameAr} - الرئيسية`} className="group flex shrink-0 items-center gap-2.5">
          <Logo className="h-9 w-auto text-neutral-900 sm:h-10 transition-transform group-hover:-rotate-6" />
          <span className="flex flex-col leading-none">
            <span className="text-lg font-bold">{SITE.nameAr}</span>
            <span className="text-[10px] font-medium tracking-[0.3em] text-neutral-400">{SITE.nameEn}</span>
          </span>
        </Link>
        {/* في الجوال: أيقونات بدل النصوص حتى لا يتجاوز الشريط عرض الشاشة */}
        <nav className="flex min-w-0 items-center gap-0.5 text-sm sm:gap-1">
          <Link href="/products" className={`rounded-lg px-2 py-2 font-medium hover:bg-neutral-100 sm:px-3 ${user ? 'hidden sm:block' : ''}`}>المنتجات</Link>
          <Link href="/contact" className="hidden rounded-lg px-3 py-2 font-medium hover:bg-neutral-100 sm:block">الدعم</Link>
          <WishlistLink />
          <CartLink />
          <ThemeToggle />
          {user ? (
            <>
              {isAdmin && (
                <Link href="/admin" aria-label="لوحة الإدارة" title="لوحة الإدارة" className="btn-ghost border-accent px-2.5 text-accent sm:px-4">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 sm:hidden" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z" /></svg>
                  <span className="hidden sm:inline">الإدارة</span>
                </Link>
              )}
              <Link href="/account" aria-label="حسابي" title="حسابي" className="btn-ghost px-2.5 sm:px-4">
                <svg viewBox="0 0 24 24" className="h-4 w-4 sm:hidden" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
                <span className="hidden sm:inline">حسابي</span>
              </Link>
              {/* الخروج في الجوال من صفحة «حسابي» */}
              <form action="/api/auth/signout" method="post" className="hidden sm:block"><button className="rounded-lg px-3 py-2 text-neutral-500 hover:bg-neutral-100">خروج</button></form>
            </>
          ) : (
            <Link href="/login" className="btn px-4 py-2 text-sm">دخول</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
