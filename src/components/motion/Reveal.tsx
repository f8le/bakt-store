import type { CSSProperties, ReactNode } from 'react';

// ظهور عند دخول مجال الرؤية. مكوّن خادم (بلا hydration): يتولى سكربت الـ head التفعيل،
// وبدون JavaScript يبقى المحتوى ظاهرًا. التتابع (Stagger) محدود بـ 8 خطوات كي لا ينتظر الزائر طويلًا.
export default function Reveal({ index = 0, as: Tag = 'div', className = '', children }: { index?: number; as?: 'div' | 'section' | 'li' | 'article'; className?: string; children: ReactNode }) {
  return <Tag className={`reveal ${className}`} style={{ '--i': Math.min(Math.max(index, 0), 8) } as CSSProperties}>{children}</Tag>;
}
