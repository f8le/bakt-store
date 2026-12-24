import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { HttpError } from './http-error';
import { HideOrders } from './schemas';

/** طلبات العميل نفسه. المخفي يعود للظهور إن اكتمل دفعه بعد إخفائه (وصول تأكيد الدفع متأخرًا) */
export async function listMyOrders(sb: SupabaseClient, userId: string) {
  const { data, error } = await sb.from('orders')
    .select('id,product_name,quantity,total_halalas,payment_status,fulfillment_status,created_at')
    .eq('user_id', userId) // سياسة RLS تسمح للأدمن بكل الطلبات، فنقيّدها هنا بصاحب الحساب
    .or('hidden_by_customer_at.is.null,payment_status.in.(paid,refunded)')
    .order('created_at', { ascending: false }).limit(50);
  if (error) throw error;
  return data ?? [];
}

/** يخفي طلبًا غير مدفوع، أو كل غير المدفوعة. القاعدة تتحقق من المالك والحالة */
export async function hideMyOrders(sb: SupabaseClient, body: unknown) {
  const input = HideOrders.parse(body);
  const { data, error } = await sb.rpc('hide_my_orders', { p_order: 'orderId' in input ? input.orderId : null });
  if (error) throw error;
  if ('orderId' in input && !data) throw new HttpError(409, 'لا يمكن حذف هذا الطلب');
  return { hidden: data as number };
}
