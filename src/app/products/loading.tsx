import { ProductGridSkeleton, Skeleton, SkeletonRegion } from '@/components/ui/Skeletons';

// صفحة عامة بلا حالات 404/تحويل، فآمن استخدام loading.tsx هنا
export default function Loading() {
  return (
    <SkeletonRegion label="جارٍ تحميل المنتجات…">
      <div className="space-y-5"><Skeleton className="h-8 w-40" /><Skeleton className="h-12 w-full" /><Skeleton className="h-8 w-2/3" /><ProductGridSkeleton /></div>
    </SkeletonRegion>
  );
}
