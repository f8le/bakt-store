'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/*
 * المفضلة:
 *  - الزائر: تُحفظ في localStorage.
 *  - المسجّل: تُحفظ في حسابه عبر /api/me/wishlist. عند أول تحميل بعد الدخول
 *    تُدمج مفضلة المتصفح في الحساب ثم تُمسح من المتصفح.
 */
const KEY = 'wishlist';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readLocal(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && UUID.test(x)).slice(0, 100) : [];
  } catch { return []; }
}
function writeLocal(ids: string[]) {
  try { ids.length ? localStorage.setItem(KEY, JSON.stringify(ids)) : localStorage.removeItem(KEY); } catch {}
}
const api = (method: string, body?: unknown) =>
  fetch('/api/me/wishlist', { method, headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined })
    .then(async (r) => { if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? 'error'); return r.json(); });

type Ctx = { ids: string[]; ready: boolean; has: (id: string) => boolean; toggle: (id: string) => Promise<void>; error: string | null };
const WishlistCtx = createContext<Ctx | null>(null);

export function WishlistProvider({ loggedIn, children }: { loggedIn: boolean; children: React.ReactNode }) {
  const [ids, setIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const local = readLocal();
      if (!loggedIn) { if (alive) { setIds(local); setReady(true); } return; }
      try {
        if (local.length) { await api('POST', { productIds: local }); writeLocal([]); }
        const { productIds } = await api('GET');
        if (alive) setIds(productIds);
      } catch { if (alive) setIds(local); }
      if (alive) setReady(true);
    })();
    return () => { alive = false; };
  }, [loggedIn]);

  const toggle = useCallback(async (id: string) => {
    setError(null);
    const had = ids.includes(id);
    const next = had ? ids.filter((x) => x !== id) : [id, ...ids].slice(0, 100);
    setIds(next);                                     // تحديث فوري، ونتراجع عند الفشل
    if (!loggedIn) { writeLocal(next); return; }
    try {
      await (had ? api('DELETE', { productId: id }) : api('POST', { productIds: [id] }));
    } catch (e) {
      setIds(ids);
      setError(e instanceof Error && e.message !== 'error' ? e.message : 'تعذّر تحديث المفضلة، حاول مرة أخرى');
    }
  }, [ids, loggedIn]);

  const value = useMemo<Ctx>(() => ({ ids, ready, has: (id) => ids.includes(id), toggle, error }), [ids, ready, toggle, error]);
  return <WishlistCtx.Provider value={value}>{children}</WishlistCtx.Provider>;
}

export function useWishlist() {
  const c = useContext(WishlistCtx);
  if (!c) throw new Error('useWishlist outside WishlistProvider');
  return c;
}
