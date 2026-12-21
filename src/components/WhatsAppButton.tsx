import { SITE } from '@/lib/site';
import { getSettings } from '@/lib/settings';

/** زر واتساب عائم أسفل الشاشة (يسار، لأن الموقع RTL) */
export default async function WhatsAppButton() {
  const { whatsapp } = await getSettings();
  const href = `https://wa.me/${whatsapp}?text=${encodeURIComponent(`مرحبًا ${SITE.nameAr}، عندي استفسار`)}`;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label="تواصل معنا عبر واتساب" title="تواصل معنا عبر واتساب"
      className="wa-fab group fixed bottom-5 end-5 z-40 flex items-center gap-2 rounded-full bg-[#25d366] p-3.5 text-white shadow-lg shadow-black/20 transition hover:scale-105 hover:shadow-[0_0_28px_-4px_#25d366] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25d366]">
      <svg viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor" aria-hidden="true">
        <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.39-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.6-.92-2.2-.24-.58-.48-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.3 1.27.49 1.7.63.71.23 1.36.2 1.88.12.57-.09 1.75-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35M12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.31l-.34-.2-3.57.93.95-3.48-.22-.36a9.4 9.4 0 0 1-1.45-5.02c0-5.2 4.24-9.44 9.45-9.44 2.52 0 4.9.99 6.68 2.77a9.38 9.38 0 0 1 2.76 6.68c0 5.21-4.24 9.44-9.45 9.44m8.04-17.48A11.3 11.3 0 0 0 12.05.7C5.78.7.68 5.8.68 12.06c0 2 .52 3.96 1.52 5.68L.58 23.3l5.69-1.5a11.3 11.3 0 0 0 5.43 1.39h.01c6.26 0 11.36-5.1 11.36-11.36 0-3.03-1.18-5.89-3.33-8.03" />
      </svg>
      <span className="hidden max-w-0 overflow-hidden whitespace-nowrap text-sm font-bold transition-all duration-300 group-hover:max-w-40 sm:inline">تواصل معنا</span>
    </a>
  );
}
