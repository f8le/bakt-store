'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

type Props = { nameAr: string; nameEn: string; authed: boolean; isAdmin: boolean };
const UserIcon = () => (
  <svg className="nav-ico h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>
);

export default function NavShell({ nameAr, nameEn, authed, isAdmin }: Props) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLElement>(null);
  const burger = useRef<HTMLButtonElement>(null);
  const is = (p: string) => (pathname === p || pathname.startsWith(p + '/') ? 'page' : undefined);

  useEffect(() => {          // خلفية زجاجية بعد التمرير (بلا تغيير في الارتفاع)
    let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setScrolled(window.scrollY > 8)); };
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', on); };
  }, []);

  useEffect(() => { setOpen(false); }, [pathname]);       // إغلاق عند اختيار رابط/تغيّر الصفحة

  useEffect(() => {                                       // Escape والضغط خارج القائمة
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); burger.current?.focus(); } };
    const down = (e: PointerEvent) => { if (root.current && !root.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('keydown', key); document.addEventListener('pointerdown', down);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('pointerdown', down); };
  }, [open]);

  const signout = (cls: string) => (
    <form action="/api/auth/signout" method="post"><button className={cls}>خروج</button></form>
  );

  return (
    <header ref={root} className="nav nav-in" data-scrolled={scrolled ? 'true' : 'false'}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" className="flex items-baseline gap-2" aria-label={`${nameAr} - الصفحة الرئيسية`}>
          <span className="text-xl font-bold text-link">{nameAr}</span>
          <span className="text-xs font-medium tracking-widest text-ink-3">{nameEn}</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="التنقل الرئيسي">
          <Link href="/products" className="navlink" aria-current={is('/products')}>المنتجات</Link>
          <Link href="/contact" className="navlink" aria-current={is('/contact')}>الدعم</Link>
          {authed ? (
            <>
              {isAdmin && <Link href="/admin" className="btn-ghost !border-brand/60 !text-link">الإدارة</Link>}
              <Link href="/account" className="btn-ghost"><UserIcon />حسابي</Link>
              {signout('navlink')}
            </>
          ) : <Link href="/login" className="btn-ghost"><UserIcon />دخول</Link>}
        </nav>

        <button ref={burger} type="button" className="btn-ghost !px-3 md:hidden" aria-label={open ? 'إغلاق القائمة' : 'فتح القائمة'}
          aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((o) => !o)}>
          <span className="burger" aria-hidden="true"><i /><i /><i /></span>
        </button>
      </div>

      <div id="mobile-menu" className="sheet md:hidden" data-open={open ? 'true' : 'false'} inert={!open}>
        <nav className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-3" aria-label="قائمة الجوال">
          {[['/products', 'المنتجات'], ['/contact', 'الدعم'], ...(authed ? [['/account', 'حسابي'], ...(isAdmin ? [['/admin', 'الإدارة']] : [])] : [['/login', 'دخول'], ['/signup', 'إنشاء حساب']])].map(([href, label], i) => (
            <Link key={href} href={href} style={{ '--i': i } as React.CSSProperties} className="sheet-item navlink !py-3 !text-base" aria-current={is(href)}>{label}</Link>
          ))}
          {authed && <div className="sheet-item" style={{ '--i': 4 } as React.CSSProperties}>{signout('navlink !py-3 !text-base w-full text-start')}</div>}
        </nav>
      </div>
    </header>
  );
}
