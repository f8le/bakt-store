// هياكل تحميل (Shimmer). كلها مكوّنات خادم بلا JavaScript
export const Skeleton = ({ className = '' }: { className?: string }) => <div aria-hidden="true" className={`skeleton ${className}`} />;

export function SkeletonRegion({ children, label = 'جارٍ التحميل…' }: { children: React.ReactNode; label?: string }) {
  return <div role="status" aria-busy="true"><span className="sr-only">{label}</span>{children}</div>;
}

export function ProductGridSkeleton({ n = 8 }: { n?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="card overflow-hidden"><Skeleton className="aspect-square !rounded-none" />
          <div className="space-y-2 p-3"><Skeleton className="h-4 w-4/5" /><Skeleton className="h-3 w-1/2" /><Skeleton className="h-5 w-1/3" /></div></div>
      ))}
    </div>
  );
}
export const CardListSkeleton = ({ n = 4 }: { n?: number }) => (
  <div className="space-y-2">{Array.from({ length: n }, (_, i) => <div key={i} className="card space-y-2 p-4"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-3 w-1/4" /></div>)}</div>
);
export const StatsSkeleton = () => (
  <div className="space-y-6">
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="card space-y-3 p-4"><Skeleton className="h-3 w-1/2" /><Skeleton className="h-7 w-2/3" /></div>)}</div>
    <div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-40" /><Skeleton className="h-40" /></div>
  </div>
);
export const TableSkeleton = ({ rows = 6 }: { rows?: number }) => (
  <div className="card divide-y overflow-hidden">{Array.from({ length: rows }, (_, i) => <div key={i} className="flex items-center gap-4 p-3"><Skeleton className="h-4 w-1/4" /><Skeleton className="h-4 w-1/5" /><Skeleton className="h-4 w-1/6" /></div>)}</div>
);
