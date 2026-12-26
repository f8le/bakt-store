'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from './Icon';
import { ADMIN_NAV } from '@/lib/admin-nav';
import type { Perm } from '@/lib/staff';
import { useEffect, useState } from 'react';
import { setPending, usePending } from '@/lib/pending-nav';
import { press } from './motion';


export default function AdminNav({ owner, perms }: { owner: boolean; perms: Perm[] }) {
  const NAV = ADMIN_NAV.filter((n) => owner || n.href === '/admin' || (n.perm && perms.includes(n.perm)));
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);                       // إغلاق القائمة عند الانتقال (جوال)
  const to = usePending(path);
  const shown = to?.startsWith('/admin') ? to : path;            // التحديد ينتقل لحظة الضغط
  const active = (href: string) => (href === '/admin' ? shown === '/admin' : shown === href || shown.startsWith(href + '/'));
  const go = (e: React.MouseEvent, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    setOpen(false);
    if (href !== path) setPending({ from: path, to: href });
  };
  const current = NAV.find((n) => active(n.href));

  const links = (
    <ul className="space-y-0.5">
      {NAV.map((n, i) => (
        <li key={n.href} style={{ '--i': i } as React.CSSProperties}>
          {n.group && n.group !== NAV[i - 1]?.group && <div className="px-3 pb-1 pt-4 text-[11px] font-semibold text-neutral-400">{n.group}</div>}
          <Link href={n.href} aria-current={active(n.href) ? 'page' : undefined} onClick={(e) => go(e, n.href)}
            onPointerDown={(e) => { if (e.button === 0) press(e.currentTarget.querySelector('svg')); }}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${active(n.href)
              ? 'bg-brand/15 font-semibold text-accent' : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'}`}>
            <Icon name={n.icon} />{n.label}
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      {/* جوال: زر يفتح القائمة */}
      <div className="md:hidden">
        <button type="button" onClick={(e) => { press(e.currentTarget.querySelector('svg:last-child')); setOpen((o) => !o); }} aria-expanded={open} aria-controls="admin-nav"
          className="card flex w-full items-center justify-between px-4 py-3 text-sm font-semibold">
          <span className="flex items-center gap-2">{current && <Icon name={current.icon} />}{current?.label ?? 'لوحة الإدارة'}</span>
          <Icon name={open ? 'x' : 'list'} />
        </button>
        <div className="admin-menu" data-open={open || undefined} inert={!open}>
          <div><nav id="admin-nav" aria-label="لوحة الإدارة" className="card mt-2 p-2">{links}</nav></div>
        </div>
      </div>
      {/* كمبيوتر: قائمة جانبية ثابتة */}
      <nav aria-label="لوحة الإدارة" className="card sticky top-20 hidden h-fit p-2 md:block">
        <div className="px-3 pb-1 pt-2 text-xs font-bold text-neutral-500">لوحة الإدارة</div>
        {links}
      </nav>
    </>
  );
}
