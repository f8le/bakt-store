'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

// أيقونات خطية بسيطة (مسارات SVG)
const I = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  banner: 'M3 5h18v10H3zM7 19h10M10 9l2 2 3-3',
  products: 'M20 7l-8-4-8 4 8 4 8-4zM4 7v10l8 4 8-4V7M12 11v10',
  inventory: 'M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01',
  orders: 'M6 2h12l2 4v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6zM4 6h16M9 11h6M9 15h4',
  customers: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  reviews: 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z',
  coupons: 'M20 12V8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v4a2 2 0 0 1 0 4v0a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v0a2 2 0 0 1 0-4zM10 6v12',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  categories: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  audit: 'M12 8v4l3 3M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
};
const NAV: { href: string; label: string; icon: keyof typeof I; group?: string }[] = [
  { href: '/admin', label: 'الرئيسية', icon: 'home' },
  { href: '/admin/orders', label: 'الطلبات', icon: 'orders', group: 'المبيعات' },
  { href: '/admin/customers', label: 'العملاء', icon: 'customers' },
  { href: '/admin/coupons', label: 'الكوبونات', icon: 'coupons' },
  { href: '/admin/products', label: 'المنتجات', icon: 'products', group: 'الكتالوج' },
  { href: '/admin/categories', label: 'الأقسام', icon: 'categories' },
  { href: '/admin/inventory', label: 'المخزون', icon: 'inventory' },
  { href: '/admin/reviews', label: 'التقييمات', icon: 'reviews' },
  { href: '/admin/banner', label: 'البانر', icon: 'banner', group: 'المتجر' },
  { href: '/admin/settings', label: 'الإعدادات', icon: 'settings' },
  { href: '/admin/audit', label: 'السجل', icon: 'audit' },
];

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

export default function AdminNav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);                       // إغلاق القائمة عند الانتقال (جوال)
  const active = (href: string) => (href === '/admin' ? path === '/admin' : path === href || path.startsWith(href + '/'));
  const current = NAV.find((n) => active(n.href));

  const links = (
    <ul className="space-y-0.5">
      {NAV.map((n) => (
        <li key={n.href}>
          {n.group && <div className="px-3 pb-1 pt-4 text-[11px] font-semibold text-neutral-400">{n.group}</div>}
          <Link href={n.href} aria-current={active(n.href) ? 'page' : undefined}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${active(n.href)
              ? 'bg-brand/15 font-semibold text-accent' : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'}`}>
            <Icon d={I[n.icon]} />{n.label}
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      {/* جوال: زر يفتح القائمة */}
      <div className="md:hidden">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="admin-nav"
          className="card flex w-full items-center justify-between px-4 py-3 text-sm font-semibold">
          <span className="flex items-center gap-2">{current && <Icon d={I[current.icon]} />}{current?.label ?? 'لوحة الإدارة'}</span>
          <span aria-hidden>{open ? '✕' : '☰'}</span>
        </button>
        {open && <nav id="admin-nav" aria-label="لوحة الإدارة" className="card mt-2 p-2">{links}</nav>}
      </div>
      {/* كمبيوتر: قائمة جانبية ثابتة */}
      <nav aria-label="لوحة الإدارة" className="card sticky top-20 hidden h-fit p-2 md:block">
        <div className="px-3 pb-1 pt-2 text-xs font-bold text-neutral-500">لوحة الإدارة</div>
        {links}
      </nav>
    </>
  );
}
