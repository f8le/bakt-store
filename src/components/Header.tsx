import { Suspense } from 'react';
import Link from 'next/link';
import { SITE } from '@/lib/site';
import HeaderSearch from '@/components/HeaderSearch';
import ThemeToggle from '@/components/ThemeToggle';
import PressArea from '@/components/PressArea';
import NoticeBell from '@/components/NoticeBell';
import Logo from '@/components/Logo';

/** الأعلى: الشعار والبحث والوضع الداكن فقط. التنقل في الشريط السفلي (TabBar) */
export default function Header({ loggedIn }: { loggedIn: boolean }) {
  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-page/80 backdrop-blur-lg">
      <PressArea className="relative mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" aria-label={`${SITE.nameAr} - الرئيسية`} className="group flex shrink-0 items-center gap-2.5">
          <Logo className="h-9 w-auto text-neutral-900 sm:h-10 transition-transform group-hover:-rotate-6" />
          <span className="flex flex-col leading-none">
            <span className="text-lg font-bold">{SITE.nameAr}</span>
            <span className="text-[10px] font-medium tracking-[0.3em] text-neutral-400">{SITE.nameEn}</span>
          </span>
        </Link>
        <div className="flex items-center gap-1">
          <Suspense><HeaderSearch /></Suspense>
          <NoticeBell key={String(loggedIn)} loggedIn={loggedIn} />
          <ThemeToggle />
        </div>
      </PressArea>
    </header>
  );
}
