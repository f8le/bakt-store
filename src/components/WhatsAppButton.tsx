import Icon from '@/components/Icon';
import { SITE } from '@/lib/site';
import { getSettings } from '@/lib/settings';

/** زر واتساب عائم أسفل الشاشة (يسار، لأن الموقع RTL) */
export default async function WhatsAppButton() {
  const { whatsapp } = await getSettings();
  const href = `https://wa.me/${whatsapp}?text=${encodeURIComponent(`مرحبًا ${SITE.nameAr}، عندي استفسار`)}`;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label="تواصل معنا عبر واتساب" title="تواصل معنا عبر واتساب"
      className="wa-fab wa-link group fixed end-5 z-40 flex items-center gap-2 rounded-full bg-[#25d366] p-3 text-white shadow-lg shadow-black/20 transition hover:scale-105 hover:shadow-[0_0_28px_-4px_#25d366] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25d366]">
      <Icon name="whatsapp-logo" className="h-8 w-8" />
      <span className="hidden max-w-0 overflow-hidden whitespace-nowrap text-sm font-bold transition-all duration-300 group-hover:max-w-40 sm:inline">تواصل معنا</span>
    </a>
  );
}
