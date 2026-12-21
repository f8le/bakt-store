'use client';
import { BloomIcon } from './motion-controls';

/**
 * زر التبديل بين الفاتح والداكن (Bloom Toggle من UI Moments — MIT): في الفاتح هلال،
 * وفي الداكن تتفتح أشعة الشمس حول القرص واحدة تلو الأخرى. الحالة الأولية يضبطها سكربت في layout قبل الرسم.
 */
export default function ThemeToggle() {
  function toggle() {
    const dark = !document.documentElement.classList.contains('dark');
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch {}
  }
  return (
    <button type="button" onClick={toggle} aria-label="تبديل الوضع الداكن" title="الوضع الداكن/الفاتح"
      className="grid h-9 w-9 place-items-center rounded-lg text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900">
      <BloomIcon />
    </button>
  );
}
