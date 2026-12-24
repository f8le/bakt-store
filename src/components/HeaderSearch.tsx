'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

/** أيقونة البحث: تفتح خانة فوق الشريط العلوي، والنتائج في صفحة المنتجات */
export default function HeaderSearch() {
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => setOpen(false), [path]);

  const close = () => { setOpen(false); button.current?.focus(); };
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = input.current?.value.trim();
    if (!q) return input.current?.focus();
    setOpen(false);
    router.push(`/products?q=${encodeURIComponent(q)}`);
  }
  return (
    <>
      <button ref={button} type="button" onClick={() => setOpen(true)} aria-label="بحث" aria-expanded={open} title="بحث"
        className="grid h-10 w-10 place-items-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900">
        <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
      </button>
      {open && (
        <form role="search" onSubmit={submit} onKeyDown={(e) => { if (e.key === 'Escape') close(); }}
          className="absolute inset-0 z-10 flex items-center gap-2 bg-page px-4">
          <input ref={input} autoFocus name="q" type="search" enterKeyHint="search" maxLength={50} aria-label="ابحث عن منتج" placeholder="ابحث عن منتج…" className="input min-w-0 flex-1 py-2 text-base" />
          <button className="btn px-4 py-2 text-sm">بحث</button>
          <button type="button" onClick={close} aria-label="إغلاق البحث" className="grid h-10 w-8 shrink-0 place-items-center text-neutral-500">✕</button>
        </form>
      )}
    </>
  );
}
