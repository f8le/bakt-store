import { NextResponse } from 'next/server';
import { z } from 'zod';
import { CheckoutBody } from '@/lib/schemas';
import { handle } from '@/lib/api';
import { HttpError, requireUser } from '@/lib/auth';
import { admin } from '@/lib/supabase/admin';
import { cartError, toRpcItems } from '@/lib/cart';

export const POST = (req: Request) => handle(async () => {
  const user = await requireUser();
  const idem = req.headers.get('idempotency-key') ?? '';
  if (!z.string().uuid().safeParse(idem).success) throw new HttpError(400, 'طلب غير صالح');
  const body = CheckoutBody.parse(await req.json());

  // الأسعار والخصم تُحسب داخل الدالة من قاعدة البيانات، ولا تُقبل من العميل أبدًا
  const { data: order, error } = await admin().rpc('create_cart_order', {
    p_user_id: user.id, p_items: toRpcItems(body.items), p_coupon: body.couponCode ?? null, p_idem: idem,
  });
  if (error) cartError(error);
  if (order.payment_status !== 'pending') throw new HttpError(409, 'هذا الطلب تمت معالجته مسبقًا');

  // الدفع يتم في صفحة /pay/[id] التي تقرأ المبلغ من قاعدة البيانات
  return NextResponse.json({ orderId: order.id, total: order.total_halalas }, { headers: { 'Cache-Control': 'no-store' } });
});
