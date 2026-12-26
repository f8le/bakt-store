import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Icon from '@/components/Icon';
import RichText from '@/components/RichText';
import { SITE } from '@/lib/site';
import { getSettings } from '@/lib/settings';
import { guideReady } from '@/lib/store-content';

export const dynamic = 'force-dynamic';   // يُكتب من لوحة الإدارة

export async function generateMetadata(): Promise<Metadata> {
  const { guide } = await getSettings();
  if (!guideReady(guide)) return { title: 'الصفحة غير موجودة', robots: { index: false } };
  return { title: guide.title, description: (guide.intro || guide.title).slice(0, 160), alternates: { canonical: '/activation' } };
}

/** شرح التفعيل: مقدمة، خطوات مرقّمة، ملاحظة أخيرة، ثم المساعدة */
export default async function Activation() {
  const { guide, whatsapp } = await getSettings();
  if (!guideReady(guide)) notFound();
  return (
    <article className="mx-auto max-w-2xl space-y-5">
      <nav aria-label="مسار الصفحة" className="flex items-center gap-1.5 text-sm text-neutral-500">
        <Link href="/" className="hover:text-accent">الرئيسية</Link><Icon name="caret-left" className="h-3.5 w-3.5" /><span aria-current="page">{guide.title}</span>
      </nav>
      <header className="space-y-3">
        <h1 className="text-2xl font-bold leading-snug md:text-3xl">{guide.title}</h1>
        {guide.intro && <RichText text={guide.intro} className="text-neutral-700" />}
      </header>
      <ol className="card divide-y divide-neutral-200 px-5">
        {guide.steps.map((s, i) => (
          <li key={i} className="flex gap-4 py-5">
            <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand font-bold text-brand-ink">{i + 1}</span>
            <div className="min-w-0 flex-1 space-y-1 pt-0.5">
              {s.title && <h2 className="text-lg font-bold">{s.title}</h2>}
              {s.body && <RichText text={s.body} className="text-neutral-700" />}
            </div>
          </li>
        ))}
      </ol>
      {guide.note && <div className="card border-brand/40 bg-brand/5 p-5"><RichText text={guide.note} /></div>}
      <a href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`مرحبًا ${SITE.nameAr}، أحتاج مساعدة في: ${guide.title}`)}`} target="_blank" rel="noopener noreferrer" className="btn-ghost w-full py-3">
        <Icon name="whatsapp-logo" />واجهتك مشكلة؟ تواصل معنا
      </a>
    </article>
  );
}
