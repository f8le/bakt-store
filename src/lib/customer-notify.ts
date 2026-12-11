import 'server-only';
import { admin } from './supabase/admin';
import { sendEmail } from './email';
import { escapeHtml } from './notify';
import { formatSAR } from './format';
import { SITE } from './site';
import { getSettings } from './settings';

export type CustomerEvent = 'delivered' | 'processing' | 'refunded';

const COPY: Record<CustomerEvent, { subject: string; head: string; body: string; cta: string; path: (id: string) => string }> = {
  delivered: { subject: 'تم تسليم طلبك', head: 'طلبك جاهز 🎉', body: 'تم تأكيد الدفع وتسليم طلبك. تجد منتجك في حسابك ضمن «منتجاتي».', cta: 'عرض منتجاتي', path: () => '/account/products' },
  processing: { subject: 'استلمنا دفعتك', head: 'استلمنا دفعتك', body: 'تم تأكيد الدفع، ونعمل على تجهيز طلبك. سيصلك بريد آخر فور تسليمه، ولا داعي لأي إجراء منك.', cta: 'متابعة الطلب', path: (id) => `/orders/${id}` },
  refunded: { subject: 'تم استرداد مبلغ طلبك', head: 'تم استرداد المبلغ', body: 'أعدنا مبلغ طلبك إلى وسيلة الدفع نفسها. قد يستغرق ظهوره في حسابك البنكي بضعة أيام عمل حسب البنك.', cta: 'تفاصيل الطلب', path: (id) => `/orders/${id}` },
};

/** قالب بريد عربي بسيط (RTL). المدخلات تُهرَّب */
export function renderEmail(ev: CustomerEvent, o: { id: string; product_name: string; total_halalas: number }, support: string) {
  const c = COPY[ev];
  const url = `${SITE.url}${c.path(o.id)}`;
  return `<!doctype html><html lang="ar" dir="rtl"><body style="margin:0;background:#f6f8f7;font-family:Tahoma,Arial,sans-serif;color:#0a0e0c">
<div style="max-width:520px;margin:0 auto;padding:24px">
<div style="font-size:20px;font-weight:bold;margin-bottom:16px">${escapeHtml(SITE.nameAr)} <span style="color:#6d7c74;font-size:12px;letter-spacing:3px">${escapeHtml(SITE.nameEn)}</span></div>
<div style="background:#fff;border:1px solid #e3e8e5;border-radius:16px;padding:24px">
<h1 style="font-size:20px;margin:0 0 8px">${c.head}</h1>
<p style="line-height:1.8;margin:0 0 16px;color:#34413a">${c.body}</p>
<table style="width:100%;font-size:14px;border-top:1px solid #e3e8e5;padding-top:12px;margin-bottom:20px">
<tr><td style="color:#6d7c74;padding:4px 0">الطلب</td><td style="text-align:left">${escapeHtml(o.product_name)}</td></tr>
<tr><td style="color:#6d7c74;padding:4px 0">المبلغ</td><td style="text-align:left;font-weight:bold">${formatSAR(o.total_halalas)}</td></tr>
<tr><td style="color:#6d7c74;padding:4px 0">رقم الطلب</td><td style="text-align:left;font-family:monospace">${o.id.slice(0, 8)}</td></tr>
</table>
<a href="${url}" style="display:inline-block;background:#2bf07a;color:#03190b;font-weight:bold;text-decoration:none;padding:12px 20px;border-radius:12px">${c.cta}</a>
</div>
<p style="font-size:12px;color:#6d7c74;line-height:1.7;margin-top:16px">لأي استفسار: ${escapeHtml(support)}<br>لن نطلب منك أبدًا كلمة المرور أو بيانات بطاقتك عبر البريد.</p>
</div></body></html>`;
}

/** بريد للعميل عن طلبه. لا يرمي أخطاء أبدًا */
export async function notifyCustomer(orderId: string, ev: CustomerEvent) {
  try {
    const db = admin();
    const { data: o } = await db.from('orders').select('id,user_id,product_name,total_halalas').eq('id', orderId).maybeSingle();
    if (!o) return;
    const { data: u } = await db.auth.admin.getUserById(o.user_id);
    const to = u?.user?.email;
    if (!to) return;
    const s = await getSettings();
    await sendEmail(to, `${COPY[ev].subject} - ${SITE.nameAr}`, renderEmail(ev, o, `${s.email} · واتساب ${s.whatsapp}`));
  } catch { /* البريد اختياري */ }
}
