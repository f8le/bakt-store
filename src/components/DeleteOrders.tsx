'use client';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { HoldButton } from './motion-controls';

/** يحذف طلبًا غير مدفوع من قائمة العميل، وبلا orderId يحذف كل غير المدفوعة */
export default function DeleteOrders({ orderId }: { orderId?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [refreshing, refresh] = useTransition();
  const [err, setErr] = useState('');

  async function remove() {
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/me/orders', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(orderId ? { orderId } : { all: true }) });
      if (!r.ok) setErr((await r.json().catch(() => null))?.error ?? 'تعذّر الحذف');
      refresh(() => router.refresh());
    } catch { setErr('تعذّر الاتصال، حاول مرة أخرى'); }
    setBusy(false);
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-sm">
      <HoldButton disabled={busy || refreshing} onConfirm={remove} className="px-3 py-1.5">{orderId ? 'حذف' : 'حذف كل غير المدفوعة'}</HoldButton>
      {err && <span role="alert" className="text-xs text-red-600">{err}</span>}
    </span>
  );
}
