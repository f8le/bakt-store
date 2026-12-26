import Link from 'next/link';
import { getSettings } from '@/lib/settings';
import { SITE } from '@/lib/site';
import { guideReady } from '@/lib/store-content';
import type { IconName } from '@/lib/icons';
import Icon from './Icon';
import Logo from './Logo';
import PayLogos from './PayLogos';

const LINKS = [['/faq', 'الأسئلة الشائعة'], ['/contact', 'تواصل معنا'], ['/terms', 'الشروط والأحكام'], ['/privacy', 'سياسة الخصوصية'], ['/refund', 'سياسة الاسترجاع']];

const Round = ({ href, label, icon }: { href: string; label: string; icon: IconName }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label}
    className="grid h-11 w-11 place-items-center rounded-xl border border-neutral-300 text-neutral-900 transition hover:border-brand hover:text-accent"><Icon name={icon} /></a>
);

/** آخر الصفحة: الشعار والوصف، حسابات التواصل، الوثيقة، تواصل معنا، روابط مهمة، طرق الدفع */
export default async function Footer() {
  const { footer, socials, freelanceDoc, whatsapp, email, guide } = await getSettings();
  const links = guideReady(guide) ? [['/activation', guide.title], ...LINKS] : LINKS;
  const heading = 'text-lg font-bold text-neutral-900';
  return (
    <footer className="mt-8 border-t border-neutral-200 bg-surface">
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-8 px-4 pb-24 pt-10 text-center text-sm text-neutral-600">
        <div className="flex flex-col items-center gap-4">
          <Logo className="h-16 w-auto text-neutral-900" />
          <span className="text-lg font-bold text-neutral-900">{SITE.nameAr} | {SITE.nameEn}</span>
          <p className="max-w-md whitespace-pre-line break-words text-base leading-8">{footer}</p>
          {socials.length > 0 && <div className="flex flex-wrap justify-center gap-3">{socials.map((s) => <Round key={s.key} href={s.url} label={s.label} icon={s.icon} />)}</div>}
        </div>
        {freelanceDoc && (
          <div className="flex items-center gap-3 text-start">
            <Icon name="seal-check" className="h-9 w-9 text-accent" />
            <div><div>وثيقة العمل الحر</div><bdi dir="ltr" className="font-bold text-neutral-900">{freelanceDoc}</bdi></div>
          </div>
        )}
        <section className="space-y-4">
          <h2 className={heading}>تواصل معنا</h2>
          <div className="flex justify-center gap-3">
            <Round href={`https://wa.me/${whatsapp}`} label="واتساب" icon="whatsapp-logo" />
            <Round href={`mailto:${email}`} label="البريد الإلكتروني" icon="envelope-simple" />
          </div>
        </section>
        <nav aria-labelledby="footer-links" className="w-full space-y-3">
          <h2 id="footer-links" className={heading}>روابط مهمة</h2>
          <ul className="grid grid-cols-2 gap-x-4">
            {links.map(([href, label], i) => <li key={href} className={links.length % 2 && i === links.length - 1 ? 'col-span-2' : ''}><Link href={href} className="block break-words py-2.5 text-base hover:text-accent">{label}</Link></li>)}
          </ul>
        </nav>
        <div className="w-full space-y-5 border-t border-dashed border-neutral-300 pt-7">
          <PayLogos />
          <p className="leading-7">الدفع يتم عبر بوابة دفع مرخّصة ولا نخزّن بيانات بطاقتك.</p>
          <p>جميع الحقوق محفوظة © {new Date().getFullYear()} {SITE.nameAr} | {SITE.nameEn}</p>
        </div>
      </div>
    </footer>
  );
}
