'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { keepOrder } from '@/lib/admin-list';

export async function patchProduct(id: string, body: object) {
  const r = await fetch(`/api/admin/products/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'تعذّر الحفظ');
}

/**
 * تعديل سريع داخل القوائم: القيمة تتغيّر على الشاشة فورًا والحفظ في الخلفية، وإن فشل تعود ويظهر الخطأ عند الصف.
 * بعد آخر حفظ تُجلب البيانات من الخادم وتحل محل القيم المؤقتة.
 */
export function useQuickEdit<T extends { id: string }>(server: T[]) {
  const router = useRouter();
  const [order] = useState(() => server.map((r) => r.id));
  const [local, setLocal] = useState<Record<string, Partial<T>>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const saving = useRef(0);
  useEffect(() => { if (!saving.current) setLocal({}); }, [server]);

  const show = (id: string, change: Partial<T>) => setLocal((l) => ({ ...l, [id]: { ...l[id], ...change } }));
  async function edit(id: string, change: Partial<T>, save: () => Promise<void>) {
    saving.current++;
    setErrors(({ [id]: _, ...rest }) => rest);
    show(id, change);
    try { await save(); }
    catch (e) {
      setLocal((l) => { const row = { ...l[id] }; for (const k of Object.keys(change) as (keyof T)[]) delete row[k]; return { ...l, [id]: row }; });
      setErrors((x) => ({ ...x, [id]: e instanceof Error && e.message !== 'Failed to fetch' && e.message !== 'Load failed' ? e.message : 'تعذّر الحفظ، تأكد من الاتصال' }));
    } finally { if (!--saving.current) router.refresh(); }
  }
  return { rows: keepOrder(server, order).map((r) => ({ ...r, ...local[r.id] })), errors, edit, show };
}

/** يحفظ البحث والتصفية في الرابط بلا طلب للخادم، فيبقيان عند الرجوع */
export function syncQuery(params: Record<string, string>) {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
  window.history.replaceState(null, '', q ? `?${q}` : window.location.pathname);
}
