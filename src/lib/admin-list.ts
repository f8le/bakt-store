import { normalize } from './search';

/** كل كلمات البحث موجودة في النص (مع توحيد الهمزات والتاء المربوطة وغيرها) */
export function matches(query: string, text: string): boolean {
  const t = normalize(text);
  return normalize(query).split(' ').filter(Boolean).every((w) => t.includes(w));
}

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
/** «25» أو «25.5» أو «٢٥٫٥» بالريال → هللات، وغير الصالح null */
export function toHalalas(v: string): number | null {
  const t = v.trim().replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d))).replace(/[,٫]/, '.');
  return /^\d+(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : null;
}
export const toSar = (h?: number | null) => (h == null ? '' : (h / 100).toFixed(2));

/** ترتيب ثابت أثناء التعديل: الصف لا يقفز من مكانه حين يتغيّر مخزونه. الجديد في الآخر */
export function keepOrder<T extends { id: string }>(rows: T[], order: string[]): T[] {
  const at = new Map(order.map((id, i) => [id, i]));
  return [...rows].sort((a, b) => (at.get(a.id) ?? Infinity) - (at.get(b.id) ?? Infinity) || 0);
}
