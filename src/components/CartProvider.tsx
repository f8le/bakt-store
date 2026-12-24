'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { cleanCart, mergeCarts, MAX_LINES, MAX_QTY, type CartLine } from '@/lib/cart-lines';
import { CART_ADDED_EVENT } from './motion';

/*
 * السلة (مثل المفضلة):
 *  - الزائر: localStorage.
 *  - المسجّل: في حسابه عبر PUT /api/me/cart (تُرسل السلة كاملة في كل تعديل).
 *    عند أول تحميل بعد الدخول تُدمج سلة المتصفح مع سلة الحساب ثم تُمسح من المتصفح.
 * السلة تحفظ المعرّف والكمية فقط؛ الأسعار تُقرأ دائمًا من السيرفر.
 */
const KEY = 'cart';
const clean = cleanCart;
const readLocal = () => { try { return clean(JSON.parse(localStorage.getItem(KEY) ?? '[]')); } catch { return []; } };
const writeLocal = (c: CartLine[]) => { try { c.length ? localStorage.setItem(KEY, JSON.stringify(c)) : localStorage.removeItem(KEY); } catch {} };

type Ctx = {
  items: CartLine[]; count: number; ready: boolean; error: string | null;
  add: (productId: string, quantity?: number) => { ok: boolean; reason?: string };
  setQty: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
};
const CartCtx = createContext<Ctx | null>(null);

export function CartProvider({ loggedIn, children }: { loggedIn: boolean; children: React.ReactNode }) {
  const [items, setItems] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const save = useCallback(async (next: CartLine[]) => {
    if (!loggedIn) { writeLocal(next); return; }
    const mine = ++seq.current;                                    // آخر تعديل هو المعتمد
    try {
      const r = await fetch('/api/me/cart', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ items: next }) });
      if (!r.ok) throw new Error();
      const d = await r.json();
      if (mine === seq.current) setItems(clean(d.items));          // السيرفر يُسقط المنتجات غير المتاحة
    } catch { if (mine === seq.current) setError('تعذّر حفظ السلة، تحقق من اتصالك'); }
  }, [loggedIn]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const local = readLocal();
      if (!loggedIn) { if (alive) { setItems(local); setReady(true); } return; }
      try {
        const r = await fetch('/api/me/cart');
        if (!r.ok) throw new Error();
        const server = clean((await r.json()).items);
        if (local.length) {
          const merged = mergeCarts(server, local);
          if (alive) setItems(merged);
          await save(merged); writeLocal([]);
        } else if (alive) setItems(server);
      } catch { if (alive) setItems(local); }
      if (alive) setReady(true);
    })();
    return () => { alive = false; };
  }, [loggedIn, save]);

  const update = useCallback((fn: (c: CartLine[]) => CartLine[]) => {
    setError(null);
    const next = clean(fn(items));
    setItems(next);
    void save(next);                                               // خارج setState: لا يتكرر في StrictMode
  }, [items, save]);

  const add = useCallback((productId: string, quantity = 1) => {
    const exists = items.some((l) => l.productId === productId);
    if (!exists && items.length >= MAX_LINES) return { ok: false, reason: `السلة تتسع لـ ${MAX_LINES} منتجات مختلفة` };
    const cur = items.find((l) => l.productId === productId)?.quantity ?? 0;
    if (cur >= MAX_QTY) return { ok: false, reason: `الحد ${MAX_QTY} قطع لكل منتج` };
    update((c) => exists ? c.map((l) => l.productId === productId ? { ...l, quantity: Math.min(l.quantity + quantity, MAX_QTY) } : l) : [...c, { productId, quantity }]);
    window.dispatchEvent(new Event(CART_ADDED_EVENT)); // يحرّك أيقونة السلة في الشريط السفلي
    return { ok: true };
  }, [items, update]);
  const setQty = useCallback((productId: string, quantity: number) => update((c) => c.map((l) => l.productId === productId ? { ...l, quantity } : l)), [update]);
  const remove = useCallback((productId: string) => update((c) => c.filter((l) => l.productId !== productId)), [update]);
  const clear = useCallback(() => update(() => []), [update]);

  const value = useMemo<Ctx>(() => ({ items, count: items.reduce((s, l) => s + l.quantity, 0), ready, error, add, setQty, remove, clear }),
    [items, ready, error, add, setQty, remove, clear]);
  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>;
}

export function useCart() {
  const c = useContext(CartCtx);
  if (!c) throw new Error('useCart outside CartProvider');
  return c;
}
