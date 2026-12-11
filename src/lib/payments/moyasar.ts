import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import { paymentEnv } from '../env';
import type { PaymentProvider } from './types';

const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export const moyasar: PaymentProvider = {
  name: 'moyasar',

  verifyWebhook(raw) {
    const body = JSON.parse(raw);
    // Moyasar ترسل secret_token داخل الـ payload ويجب مطابقته للقيمة المضبوطة في لوحتها
    if (typeof body?.secret_token !== 'string' || !safeEqual(body.secret_token, paymentEnv().MOYASAR_WEBHOOK_SECRET)) {
      throw new Error('invalid_signature');
    }
    if (typeof body.id !== 'string') throw new Error('invalid_event');
    return { eventId: body.id, type: String(body.type), paymentId: body.data?.id ?? null };
  },

  async fetchPayment(paymentId) {
    const res = await fetch(`https://api.moyasar.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: 'Basic ' + btoa(paymentEnv().MOYASAR_SECRET_KEY + ':') },
      cache: 'no-store',
    });
    if (!res.ok) throw new Error('provider_fetch_failed');
    const p = await res.json();
    const known = ['paid', 'failed', 'refunded'];
    return {
      id: p.id,
      status: known.includes(p.status) ? p.status : p.status === 'initiated' ? 'pending' : 'other',
      amountHalalas: p.amount,                 // Moyasar تعمل بأصغر وحدة (هللة)
      currency: String(p.currency).toUpperCase(),
      orderId: p.metadata?.order_id ?? null,
    };
  },

  async refund(paymentId, amountHalalas) {
    const res = await fetch(`https://api.moyasar.com/v1/payments/${encodeURIComponent(paymentId)}/refund`, {
      method: 'POST',
      headers: { Authorization: 'Basic ' + btoa(paymentEnv().MOYASAR_SECRET_KEY + ':'), 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: amountHalalas }),
      cache: 'no-store',
    });
    const p = await res.json().catch(() => ({}));
    if (!res.ok) {
      // رسالة البوابة (بلا مفاتيح) لتظهر للأدمن، مثل: الدفعة مستردة مسبقًا أو الرصيد غير كافٍ
      const err = new Error('provider_refund_failed') as Error & { detail?: string };
      err.detail = typeof p?.message === 'string' ? p.message.slice(0, 200) : undefined;
      throw err;
    }
    return { status: p.status === 'refunded' ? 'refunded' : p.status === 'paid' ? 'paid' : 'other', refundedHalalas: Number(p.refunded ?? 0) };
  },
};
