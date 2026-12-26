const Block = ({ className }: { className: string }) => <div className={`animate-pulse rounded-xl bg-neutral-200/70 motion-reduce:animate-none ${className}`} />;

/** هيكل يظهر فور الضغط على تبويب حتى تصل صفحته (PageArea) */
export default function Skeleton({ kind }: { kind: 'home' | 'grid' | 'list' | 'admin' }) {
  const cards = (n: number) => <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{Array.from({ length: n }, (_, i) => <Block key={i} className="aspect-[3/5]" />)}</div>;
  return (
    <div data-skeleton role="status" aria-label="جارٍ التحميل" className="space-y-6">
      {kind === 'home' && <><div className="full-bleed -mt-8"><Block className="h-64 w-full rounded-none" /></div><Block className="h-7 w-28" /><div className="grid grid-cols-3 gap-3">{[0, 1, 2].map((i) => <Block key={i} className="aspect-square sm:max-w-40" />)}</div>{cards(2)}</>}
      {kind === 'grid' && <><Block className="h-8 w-32" /><Block className="h-12" />{cards(4)}</>}
      {kind === 'admin' && <><Block className="h-8 w-40" /><Block className="h-24" /><Block className="h-56" />{[0, 1, 2].map((i) => <Block key={i} className="h-16" />)}</>}
      {kind === 'list' && <><Block className="h-8 w-32" />{[0, 1, 2, 3].map((i) => <Block key={i} className="h-24" />)}</>}
    </div>
  );
}
