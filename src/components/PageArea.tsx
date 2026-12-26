'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { TAB_SKELETON, setPending, usePending } from '@/lib/pending-nav';
import Skeleton from './Skeleton';

/**
 * فور الضغط على تبويب يظهر هيكل وجهته فوق الصفحة (بين الشريطين) حتى تصل صفحته.
 * طبقة ثابتة لا تمس الصفحة تحتها، فيبقى مكان التمرير محفوظًا عند الرجوع.
 * بديل عن loading.tsx: ذاك يعلّق أحيانًا التنقل بين الأقسام (/products?c=) ويجعل notFound() بحالة 200.
 */
export default function PageArea({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const to = usePending(path);
  useEffect(() => setPending(null), [path]);
  return (
    <>
      {children}
      {to && TAB_SKELETON[to] && <div className="fixed inset-0 z-[25] overflow-hidden bg-page pt-16"><div className="mx-auto max-w-6xl px-4 py-8"><Skeleton kind={TAB_SKELETON[to]} /></div></div>}
    </>
  );
}
