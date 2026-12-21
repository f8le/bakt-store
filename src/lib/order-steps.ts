/** مراحل الطلب لشريط Step Track في صفحة الطلب */
export const ORDER_STEPS = ['إنشاء الطلب', 'الدفع', 'التجهيز', 'التسليم'] as const;

/** المرحلة الحالية (1..4) ونبرة اللون، أو null حين لا يناسب الشريط (مسترد) */
export function orderStep(pay: string, ful: string): { current: number; tone: 'brand' | 'danger' } | null {
  if (pay === 'refunded') return null;
  if (pay === 'failed') return { current: 2, tone: 'danger' };
  if (pay !== 'paid') return { current: 2, tone: 'brand' };          // بانتظار الدفع
  if (ful === 'fulfilled') return { current: 4, tone: 'brand' };
  if (ful === 'failed') return { current: 3, tone: 'danger' };
  return { current: 3, tone: 'brand' };                               // مدفوع وقيد التجهيز
}
