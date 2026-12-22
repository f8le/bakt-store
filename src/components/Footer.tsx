import Link from 'next/link';
import { getSettings } from '@/lib/settings';
import { SITE } from '@/lib/site';
import Logo from './Logo';

const links = [['/faq', 'الأسئلة الشائعة'], ['/contact', 'تواصل معنا'], ['/terms', 'الشروط والأحكام'], ['/privacy', 'سياسة الخصوصية'], ['/refund', 'سياسة الاسترجاع']];

export default async function Footer() {
  const { footer } = await getSettings();
  return (
    <footer className="mt-8 border-t border-neutral-200 bg-surface">
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-8 text-sm text-neutral-500">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5 text-neutral-900">
            <Logo className="h-10 w-auto" />
            <span className="text-lg font-bold">{SITE.nameAr} | {SITE.nameEn}</span>
          </div>
          <p className="max-w-xl whitespace-pre-line break-words leading-7">{footer}</p>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {links.map(([href, label]) => <Link key={href} href={href} className="hover:text-accent">{label}</Link>)}
        </div>
        <p>© {new Date().getFullYear()} {SITE.nameAr} ({SITE.nameEn}). جميع الحقوق محفوظة. الدفع يتم عبر بوابة دفع مرخّصة ولا نخزّن بيانات بطاقتك.</p>
      </div>
    </footer>
  );
}
