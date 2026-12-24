import Icon from './Icon';

/** عرض النجوم (للعرض فقط). value من 0 إلى 5 ويُقرَّب لأقرب نجمة */
export default function Stars({ value, className = 'h-4 w-4' }: { value: number; className?: string }) {
  const full = Math.round(value);
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${value} من 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="star-fill" className={`${className} ${i <= full ? 'text-amber-400' : 'text-neutral-300'}`} />
      ))}
    </span>
  );
}
