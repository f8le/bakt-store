import { LOGO_PATH, LOGO_VIEWBOX } from '@/lib/logo';

/** شعار القطة. اللون = لون النص الحالي، فيتبدل تلقائيًا بين الفاتح والداكن */
export default function Logo({ className = 'h-8 w-auto', title }: { className?: string; title?: string }) {
  return (
    <svg viewBox={LOGO_VIEWBOX} className={className} fill="currentColor" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <path fillRule="evenodd" d={LOGO_PATH} />
    </svg>
  );
}
