import { NextResponse } from 'next/server';
import { handle } from '@/lib/api';
import { HttpError, requireAdmin } from '@/lib/auth';
import { emailConfigured, sendEmail } from '@/lib/email';
import { renderEmail } from '@/lib/customer-notify';

// بريد تجريبي لبريد الأدمن نفسه (بنفس قالب «تم التسليم»)
export const POST = () => handle(async () => {
  const me = await requireAdmin();
  if (!emailConfigured()) throw new HttpError(400, 'أضف RESEND_API_KEY و EMAIL_FROM في Cloudflare أولًا');
  if (!me.email) throw new HttpError(400, 'حسابك بلا بريد');
  const ok = await sendEmail(me.email, 'رسالة تجريبية - بريد العملاء',
    renderEmail('delivered', { id: '00000000-test', product_name: 'منتج تجريبي', total_halalas: 2900 }, 'هذه رسالة تجريبية'));
  if (!ok) throw new HttpError(502, 'تعذّر الإرسال. تأكد من المفتاح، ومن توثيق الدومين في Resend، وأن EMAIL_FROM من الدومين الموثّق');
  return NextResponse.json({ ok: true, to: me.email });
});
