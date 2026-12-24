import type { Ref } from 'react';
import { ICONS, TINTS, type IconName } from '@/lib/icons';

/** أيقونات الموقع كلها من عائلة واحدة (Phosphor). اللون = لون النص، وtint يملؤها بلون شفاف (للعنصر النشط) */
export default function Icon({ name, className = 'h-5 w-5', tint = false, ref }: { name: IconName; className?: string; tint?: boolean; ref?: Ref<SVGSVGElement> }) {
  return (
    <svg ref={ref} viewBox="0 0 256 256" className={`shrink-0 ${className}`} fill="currentColor" aria-hidden="true">
      {tint && TINTS[name] && <path d={TINTS[name]} opacity=".25" />}
      <path d={ICONS[name]} />
    </svg>
  );
}
