/** عرض النجوم (للعرض فقط). value من 0 إلى 5 ويُقرَّب لأقرب نجمة */
export default function Stars({ value, className = 'h-4 w-4' }: { value: number; className?: string }) {
  const full = Math.round(value);
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${value} من 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} viewBox="0 0 24 24" className={`${className} ${i <= full ? 'text-amber-400' : 'text-neutral-300'}`} fill="currentColor" aria-hidden="true">
          <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />
        </svg>
      ))}
    </span>
  );
}
