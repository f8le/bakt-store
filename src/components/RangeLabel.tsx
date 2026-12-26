'use client';
import { useLinkStatus } from 'next/link';

/** نص رابط ينبض حتى تصل بياناته (المسار نفسه يتغيّر فيه الاستعلام فقط) */
export default function RangeLabel({ children }: { children: React.ReactNode }) {
  const { pending } = useLinkStatus();
  return <span className={pending ? 'animate-pulse text-accent motion-reduce:animate-none' : ''}>{children}</span>;
}
