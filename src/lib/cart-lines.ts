// منطق السلة الخالص (بلا React): يُستخدم في المتصفح ويُختبر مباشرة
export type CartLine = { productId: string; quantity: number };
export const MAX_LINES = 10, MAX_QTY = 5;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** ينظّف سلة من مصدر غير موثوق (localStorage/استجابة): معرّفات صالحة، بلا تكرار، كميات 1..5، حد 10 */
export function cleanCart(v: unknown): CartLine[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>(); const out: CartLine[] = [];
  for (const x of v) {
    const id = (x as CartLine)?.productId, q = Math.floor(Number((x as CartLine)?.quantity));
    if (typeof id !== 'string' || !UUID.test(id) || seen.has(id) || !(q >= 1)) continue;
    seen.add(id); out.push({ productId: id, quantity: Math.min(q, MAX_QTY) });
  }
  return out.slice(0, MAX_LINES);
}

/** دمج سلتين: الكميات تُجمع حتى الحد، والحد 10 منتجات */
export function mergeCarts(a: CartLine[], b: CartLine[]) {
  const m = new Map(a.map((l) => [l.productId, l.quantity]));
  for (const l of b) m.set(l.productId, Math.min((m.get(l.productId) ?? 0) + l.quantity, MAX_QTY));
  return cleanCart([...m].map(([productId, quantity]) => ({ productId, quantity })));
}
