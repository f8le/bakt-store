'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV = [['/admin', 'الرئيسية'], ['/admin/products', 'المنتجات'], ['/admin/inventory', 'المخزون'], ['/admin/orders', 'الطلبات'], ['/admin/customers', 'العملاء'], ['/admin/audit', 'السجل']];
export default function AdminNav() {
  const p = usePathname();
  const cur = (h: string) => (h === '/admin' ? p === '/admin' : p === h || p.startsWith(h + '/'));
  return (
    <nav className="-mx-4 flex gap-1 overflow-x-auto border-b border-line bg-surface/60 px-4 py-1" aria-label="أقسام الإدارة">
      {NAV.map(([href, label]) => <Link key={href} href={href} className="tab" aria-current={cur(href) ? 'page' : undefined}>{label}</Link>)}
    </nav>
  );
}
