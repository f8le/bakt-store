import Link from 'next/link';
import type { Category } from '@/lib/storefront';
import Rail from './Rail';

/** التصنيفات: مربعات صور فقط بحافة سفلية ملوّنة، ثلاثة كاملة بعرض الجوال. الاسم يظهر داخل المربع إن لم تكن للقسم صورة */
export default function CategoryRow({ items }: { items: Category[] }) {
  return (
    <Rail id="cats" title="التصنيفات" auto gap="gap-3">
      {items.map((c) => (
        <Link key={c.id} data-reveal href={`/products?c=${c.slug}`} aria-label={c.name}
          className="group relative block aspect-square w-[calc((100%-1.5rem)/3)] shrink-0 snap-start overflow-hidden rounded-lg bg-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:w-40">
          <span className="absolute inset-x-0 bottom-[5px] top-0 overflow-hidden rounded-b-lg bg-[#0d1511]">
            {c.image_url ? <img src={c.image_url} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
              : <span className="grid h-full place-items-center p-2 text-center text-base font-bold text-white">{c.name}</span>}
          </span>
          <svg viewBox="0 0 32 8" className="absolute bottom-[4px] start-1/2 h-2 w-8 translate-x-1/2 text-brand" fill="currentColor" aria-hidden="true"><path d="M0 8 16 0l16 8z" /></svg>
        </Link>
      ))}
    </Rail>
  );
}
