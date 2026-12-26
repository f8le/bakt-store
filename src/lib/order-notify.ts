import 'server-only';
import { admin } from './supabase/admin';
import { escapeHtml, notifyTelegram } from './notify';
import { formatSAR } from './format';
import { SITE } from './site';
import { notifyCustomer } from './customer-notify';
import { flushPush } from './push';

/** تنبيه الأدمن بعد معالجة دفعة: طلب جديد مدفوع، أو فشل تسليم، أو مبلغ غير مطابق. لا يرمي أخطاء */
export async function notifyPayment(result: string, orderId: string, amountHalalas: number) {
  try {
    if (!['ok', 'amount_mismatch', 'already_paid'].includes(result)) return;      // المكرر لا يُنبَّه عنه مرتين
    const { data: o } = await admin().from('orders').select('id,product_name,total_halalas,fulfillment_status,coupon_code').eq('id', orderId).maybeSingle();
    if (!o) return;
    const link = `${SITE.url}/admin/orders/${o.id}`;
    const head = result !== 'ok' ? (result === 'amount_mismatch' ? '⚠️ <b>دفعة بمبلغ غير مطابق</b>' : '⚠️ <b>دفعة إضافية لطلب مدفوع</b> (تحتاج استردادًا)')
      : o.fulfillment_status === 'failed' ? '🔴 <b>طلب مدفوع تعذّر تسليمه</b> (نفاد مخزون)'
      : o.fulfillment_status === 'pending' ? '🟡 <b>طلب مدفوع ينتظر التسليم</b>\nأضف الكود لمخزون المنتج ليُسلَّم تلقائيًا' : '🟢 <b>طلب جديد مدفوع</b>';
    const lines = [head, `المنتجات: ${escapeHtml(o.product_name)}`,
      `المبلغ: ${formatSAR(result === 'ok' ? o.total_halalas : amountHalalas)}${o.coupon_code ? ` (كوبون ${escapeHtml(o.coupon_code)})` : ''}`,
      `الطلب: <a href="${link}">${o.id.slice(0, 8)}</a>`];
    // الطلب الناجح ينشئ إشعاراته في القاعدة. المشكلة لا تغيّر حالة الطلب، فننشئ إشعارها هنا
    if (result !== 'ok') await admin().rpc('notice_owners', { p_kind: 'order', p_title: result === 'amount_mismatch' ? 'دفعة بمبلغ غير مطابق' : 'دفعة زائدة لطلب مدفوع، تحتاج استرداد', p_body: `${o.product_name}، ${formatSAR(amountHalalas)}`, p_url: `/admin/orders/${o.id}`, p_key: null });
    await Promise.all([
      flushPush(),
      notifyTelegram(lines.join('\n')),
      // بريد العميل: فقط عند دفعة جديدة ناجحة (لا عند المبالغ غير المطابقة)
      result === 'ok' ? notifyCustomer(o.id, o.fulfillment_status === 'fulfilled' ? 'delivered' : 'processing') : Promise.resolve(),
      result === 'ok' ? notifyLowStock(o.id) : Promise.resolve(),
    ]);
  } catch { /* التنبيه اختياري */ }
}

/** بعد تسليم طلب: تنبيه تيليجرام إذا وصل منتج لحد التنبيه أو نفد (مرة عند كل حالة، لا عند كل بيع). لا يرمي */
export async function notifyLowStock(orderId: string) {
  try {
    const db = admin();
    const { data: items } = await db.from('order_items').select('product_id').eq('order_id', orderId);
    for (const pid of new Set((items ?? []).map((i) => i.product_id as string))) {
      const [{ data: p }, { count }] = await Promise.all([
        db.from('products').select('name,low_stock_threshold,sales_paused').eq('id', pid).maybeSingle(),
        db.from('inventory_items').select('id', { count: 'exact', head: true }).eq('product_id', pid).eq('status', 'available'),
      ]);
      if (!p || p.sales_paused || count === null) continue;
      const left = count;
      if (left !== 0 && left !== p.low_stock_threshold) continue;      // التنبيه عند عبور الحد أو النفاد فقط
      await notifyTelegram(`${left === 0 ? '🔴 <b>نفد المخزون</b>' : '🟠 <b>مخزون منخفض</b>'}\n${escapeHtml(p.name)}: باقٍ ${left}\n<a href="${SITE.url}/admin/inventory/${pid}">إضافة مخزون</a>`);
    }
  } catch { /* التنبيه اختياري */ }
}
