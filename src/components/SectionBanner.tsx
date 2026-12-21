import Link from 'next/link';
import type { PublicSlide } from '@/lib/storefront';

/** بانر عريض بين صفوف الأقسام. الضغط عليه يفتح رابطه إن وُجد */
export default function SectionBanner({ b }: { b: PublicSlide }) {
  const center = b.text_align !== 'start';
  const body = (
    <div className="full-bleed relative isolate overflow-hidden bg-[#07110b] text-white">
      {b.image_url && <img src={b.image_url} alt={b.show_text ? '' : b.title} loading="lazy" className="absolute inset-0 -z-10 h-full w-full object-cover transition duration-700 group-hover:scale-[1.02]" />}
      {b.image_url && b.show_text && <div aria-hidden className={`absolute inset-0 -z-10 ${center ? 'bg-black/45' : 'bg-gradient-to-l from-black/80 via-black/45 to-transparent'}`} />}
      <div className={`mx-auto flex min-h-[200px] max-w-6xl flex-col justify-center px-6 py-10 sm:min-h-[260px] md:min-h-[320px] ${center ? 'items-center text-center' : ''} ${b.show_text ? '' : 'invisible'}`}>
        {b.badge && <span className="mb-3 w-fit rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-xs text-brand backdrop-blur">{b.badge}</span>}
        <h2 className="max-w-2xl text-2xl font-bold leading-snug drop-shadow md:text-4xl">{b.title}</h2>
        {b.subtitle && <p className="mt-2 max-w-xl whitespace-pre-line text-white/85 md:text-lg">{b.subtitle}</p>}
        {b.button_text && b.button_link && <span className="btn mt-5">{b.button_text}</span>}
      </div>
    </div>
  );
  if (!b.button_link) return <section aria-label={b.title}>{body}</section>;
  return b.button_link.startsWith('/')
    ? <Link href={b.button_link} aria-label={b.title} className="group block">{body}</Link>
    : <a href={b.button_link} target="_blank" rel="noopener noreferrer" aria-label={b.title} className="group block">{body}</a>;
}
