'use client';
import Form from 'next/form';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

// نموذج GET عادي (يعمل بدون JS) مع تنقل داخلي بلا إعادة تحميل، وزر مسح بحركة دخول وخروج
export default function SearchBox({ q, category }: { q: string; category?: string }) {
  const [value, setValue] = useState(q);
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => setValue(q), [q]);
  return (
    <Form action="/products" className="flex gap-2" role="search">
      {category && <input type="hidden" name="c" value={category} />}
      <div className="relative flex-1">
        <input ref={input} name="q" value={value} onChange={(e) => setValue(e.target.value)} maxLength={50} placeholder="ابحث عن منتج…" aria-label="ابحث عن منتج" enterKeyHint="search" className="input pe-11" />
        {value && (
          <button type="button" aria-label="مسح البحث" className="clear-btn absolute inset-y-0 end-2 my-auto grid h-7 w-7 place-items-center rounded-full text-ink-3 transition hover:bg-white/10 hover:text-ink"
            onClick={() => { setValue(''); input.current?.focus(); if (q) router.push(category ? `/products?c=${category}` : '/products'); }}>
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>)}
      </div>
      <button className="btn">بحث</button>
    </Form>
  );
}
