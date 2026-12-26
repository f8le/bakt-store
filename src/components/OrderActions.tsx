'use client';
import { useRouter } from 'next/navigation';
import { HoldButton } from './motion-controls';
import { useState } from 'react';

/** إجراءات الطلب للأدمن: إعادة التسليم والاسترداد */
export default function OrderActions({ id, pay, ful, total, canRefund }: { id: string; pay: string; ful: string; total: string; canRefund: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<'' | 'fulfill' | 'refund'>('');
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);

  async function run(kind: 'fulfill' | 'refund') {
    setBusy(kind); setMsg(null);
    try {
      const r = await fetch(`/api/admin/orders/${id}/${kind}`, { method: 'POST' });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return setMsg({ ok: false, t: d.error ?? 'تعذّر التنفيذ' });
      setMsg(kind === 'refund' ? { ok: true, t: 'تم الاسترداد وأُبلغ العميل' }
        : d.result === 'fulfilled' ? { ok: true, t: 'تم التسليم وأُبلغ العميل' } : { ok: false, t: 'ما زال المخزون غير كافٍ. أضف مخزونًا للمنتج ثم أعد المحاولة' });
      router.refresh();
    } catch { setMsg({ ok: false, t: 'تحقق من اتصالك' }); }
    finally { setBusy(''); }
  }

  if (pay !== 'paid' || (!canRefund && ful === 'fulfilled')) return null;
  return (
    <section className="card space-y-3 p-4">
      <h2 className="font-bold">الإجراءات</h2>
      {ful === 'pending' && (
        <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <p>تم الدفع والطلب <b>ينتظر التسليم</b>. أضف الكود لمخزون المنتج وسيُسلَّم تلقائيًا، أو أعد المحاولة بعد الإضافة.</p>
          <HoldButton tone="brand" disabled={!!busy} hint="يُسلَّم الطلب من المخزون المتاح" onConfirm={() => run('fulfill')}>{busy === 'fulfill' ? 'جارٍ التسليم…' : 'تسليم الآن'}</HoldButton>
        </div>
      )}
      {ful === 'failed' && (
        <div className="space-y-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          <p>دفع العميل وتعذّر التسليم (نفاد مخزون غالبًا). أضف مخزونًا للمنتج ثم أعد محاولة التسليم، أو أعد له المبلغ.</p>
          <HoldButton tone="brand" disabled={!!busy} hint="إعادة محاولة التسليم من المخزون" onConfirm={() => run('fulfill')}>
            {busy === 'fulfill' ? 'جارٍ التسليم…' : 'إعادة محاولة التسليم'}
          </HoldButton>
        </div>
      )}
      {canRefund && <div className="space-y-2">
        {ful === 'fulfilled' && <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">تنبيه: العميل استلم المنتج فعلًا. بعد الاسترداد تختفي أكواده من حسابه، لكنه قد يكون نسخها.</p>}
        <HoldButton disabled={!!busy} hint={`يُعاد ${total} للعميل`} onConfirm={() => run('refund')}>{busy === 'refund' ? 'جارٍ الاسترداد…' : `استرداد ${total}`}</HoldButton>
        <p className="text-xs text-neutral-500">يُعاد المبلغ كاملًا إلى بطاقة العميل عبر Moyasar، ويصبح الطلب «مسترد». لا يمكن التراجع.</p>
      </div>}
      {msg && <p role="status" className={`rounded-lg p-2 text-sm ${msg.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{msg.t}</p>}
    </section>
  );
}
