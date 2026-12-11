import 'server-only';
import { admin } from './supabase/admin';
import { escapeHtml, notifyTelegram } from './notify';
import { formatSAR } from './format';
import { SITE } from './site';
import { notifyCustomer } from './customer-notify';

/** تنبيه الأدمن بعد معالجة دفعة: طلب جديد مدفوع، أو فشل تسليم، أو مبلغ غير مطابق. لا يرمي أخطاء */
export async function notifyPayment(result: string, orderId: string, amountHalalas: number) {
  try {
    if (!['ok', 'amount_mismatch', 'already_paid'].includes(result)) return;      // المكرر لا يُنبَّه عنه مرتين
    const { data: o } = await admin().from('orders').select('id,product_name,total_halalas,fulfillment_status,coupon_code').eq('id', orderId).maybeSingle();
    if (!o) return;
    const link = `${SITE.url}/admin/orders/${o.id}`;
    const head = result !== 'ok' ? (result === 'amount_mismatch' ? '⚠️ <b>دفعة بمبلغ غير مطابق</b>' : '⚠️ <b>دفعة إضافية لطلب مدفوع</b> (تحتاج استردادًا)')
      : o.fulfillment_status === 'failed' ? '🔴 <b>طلب مدفوع تعذّر تسليمه</b> (نفاد مخزون)' : '🟢 <b>طلب جديد مدفوع</b>';
    const lines = [head, `المنتجات: ${escapeHtml(o.product_name)}`,
      `المبلغ: ${formatSAR(result === 'ok' ? o.total_halalas : amountHalalas)}${o.coupon_code ? ` (كوبون ${escapeHtml(o.coupon_code)})` : ''}`,
      `الطلب: <a href="${link}">${o.id.slice(0, 8)}</a>`];
    await Promise.all([
      notifyTelegram(lines.join('\n')),
      // بريد العميل: فقط عند دفعة جديدة ناجحة (لا عند المبالغ غير المطابقة)
      result === 'ok' ? notifyCustomer(o.id, o.fulfillment_status === 'fulfilled' ? 'delivered' : 'processing') : Promise.resolve(),
    ]);
  } catch { /* التنبيه اختياري */ }
}
