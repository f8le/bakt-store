'use client';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatSAR } from '@/lib/format';
import { addRecent, searchProducts } from '@/lib/search';
import BarIcon from './BarIcon';
import Tilt from './Tilt';

type Item = { id: string; slug: string; name: string; image: string | null; price: number; inStock: boolean; category: string | null; duration: string | null; description: string | null };
type Index = { products: Item[]; categories: { slug: string; name: string }[] };
const RECENT = 'bakt-recent-search';
const SHOWN = 6;

const readRecent = (): string[] => {
  try { const v = JSON.parse(localStorage.getItem(RECENT) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 6) : []; } catch { return []; }
};
const writeRecent = (v: string[]) => { try { localStorage.setItem(RECENT, JSON.stringify(v)); } catch {} };

/** أيقونة البحث: تفتح خانة فوق الشريط العلوي مع نتائج فورية تحتها، وآخر عمليات البحث المحفوظة في الجهاز */
export default function HeaderSearch() {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [index, setIndex] = useState<Index | null>(null);
  const [failed, setFailed] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => setOpen(false), [path, params]);
  useEffect(() => {
    if (!open) return;
    setRecent(readRecent()); setFailed(false);
    let alive = true;
    fetch('/api/products/search-index').then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => alive && setIndex(d)).catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [open]);

  const text = q.trim();
  const results = useMemo(() => (index && text ? searchProducts(index.products, text) : []), [index, text]);
  const close = () => { setOpen(false); button.current?.focus(); };
  // الإغلاق بعد لحظة حتى تُرى حركة الضغط (وتغيّر الصفحة يغلقها أيضًا)
  const closeSoon = () => { setTimeout(() => setOpen(false), 300); };
  const remember = (v: string) => { const next = addRecent(readRecent(), v); writeRecent(next); setRecent(next); };
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!text) return input.current?.focus();
    remember(text);
    setOpen(false);
    router.push(`/products?q=${encodeURIComponent(text)}`);
  }
  const row = (p: Item) => (
    <li key={p.id}>
      <Tilt max={7}>
      <Link href={`/products/${p.slug}`} onClick={() => { if (text) remember(text); closeSoon(); }} className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-neutral-100 focus-visible:bg-neutral-100">
        {p.image ? <img src={p.image} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
          : <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-brand/15 font-bold text-accent">{p.name.slice(0, 1)}</span>}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{p.name}</span>
          <span className="block truncate text-xs text-neutral-500">{[p.category, p.inStock ? null : 'غير متوفر'].filter(Boolean).join(' · ')}</span>
        </span>
        <span className="shrink-0 text-sm font-semibold text-accent">{formatSAR(p.price)}</span>
      </Link>
      </Tilt>
    </li>
  );
  const heading = 'text-xs font-semibold text-neutral-500';
  const chip = 'inline-flex rounded-full border border-neutral-200 bg-surface px-3 py-1.5 text-sm transition hover:border-brand/60';
  const categories = !!index?.categories.length && (
    <section className="space-y-2">
      <h2 className={heading}>الأقسام</h2>
      <div className="flex flex-wrap gap-2">{index.categories.map((c) => <Tilt key={c.slug}><Link href={`/products?c=${encodeURIComponent(c.slug)}`} onClick={closeSoon} className={chip}>{c.name}</Link></Tilt>)}</div>
    </section>
  );

  return (
    <>
      <button ref={button} type="button" onClick={() => { setQ(''); setOpen(true); }} aria-label="بحث" aria-expanded={open} title="بحث"
        className="grid h-10 w-10 place-items-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900">
        <BarIcon name="search" />
      </button>
      {open && (
        <div role="dialog" aria-label="البحث في المتجر" onKeyDown={(e) => { if (e.key === 'Escape') close(); }} className="absolute inset-0 z-10">
          {/* نسبةً إلى الشريط لا الشاشة: backdrop-blur يجعل fixed داخله محصورًا به */}
          <button type="button" tabIndex={-1} aria-hidden="true" onClick={close} className="absolute left-1/2 top-full h-dvh w-screen -translate-x-1/2 cursor-default bg-black/50" />
          <form role="search" onSubmit={submit} className="absolute inset-0 flex items-center gap-2 bg-page px-4">
            <input ref={input} autoFocus value={q} onChange={(e) => setQ(e.target.value)} name="q" type="search" enterKeyHint="search" autoComplete="off" maxLength={50} aria-label="ابحث عن منتج" placeholder="ابحث عن منتج…" className="input min-w-0 flex-1 py-2 text-base" />
            <button className="btn px-4 py-2 text-sm">بحث</button>
            <button type="button" onClick={close} aria-label="إغلاق البحث" className="grid h-10 w-8 shrink-0 place-items-center text-neutral-500"><BarIcon name="x" className="h-5 w-5" /></button>
          </form>
          <div className="search-panel absolute inset-x-0 top-full space-y-5 overflow-y-auto overscroll-contain rounded-b-2xl border border-t-0 border-neutral-200 bg-page p-4 shadow-xl">
            <p role="status" className="sr-only">{text && index ? (results.length ? `${results.length} نتيجة` : 'لا توجد نتائج') : ''}</p>
            {failed && !index ? <p className="text-sm text-neutral-500">تعذّر تحميل النتائج الفورية. اضغط «بحث» لعرض النتائج.</p>
              : !index ? <div className="space-y-2" aria-hidden="true">{[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-neutral-100" />)}</div>
              : !text ? (
                <>
                  {recent.length > 0 && (
                    <section className="space-y-2">
                      <div className="flex items-center justify-between"><h2 className={heading}>آخر عمليات البحث</h2>
                        <button type="button" onClick={() => { writeRecent([]); setRecent([]); input.current?.focus(); }} className="p-1 text-xs text-neutral-500 hover:text-red-600">مسح</button></div>
                      <div className="flex flex-wrap gap-2">{recent.map((r) => <button key={r} type="button" onClick={() => { setQ(r); input.current?.focus(); }} className={chip}>{r}</button>)}</div>
                    </section>
                  )}
                  {categories}
                </>
              ) : results.length ? (
                <>
                  <ul className="-mx-2">{results.slice(0, SHOWN).map(row)}</ul>
                  {results.length > SHOWN && <Link href={`/products?q=${encodeURIComponent(text)}`} onClick={() => { remember(text); setOpen(false); }} className="block text-center text-sm text-accent hover:underline">عرض كل النتائج ({results.length})</Link>}
                </>
              ) : (
                <>
                  <p className="text-sm">ما لقينا نتيجة لـ «<b>{text}</b>». جرّب كلمة ثانية أو تصفّح:</p>
                  {categories}
                  {index.products.length > 0 && <section className="space-y-1"><h2 className={heading}>من منتجاتنا</h2><ul className="-mx-2">{[...index.products].sort((a, b) => +b.inStock - +a.inStock).slice(0, 3).map(row)}</ul></section>}
                </>
              )}
          </div>
        </div>
      )}
    </>
  );
}
