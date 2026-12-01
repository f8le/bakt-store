import { NextResponse } from 'next/server';
import { handle } from '@/lib/api';
import { HttpError, requireAdmin } from '@/lib/auth';
import { notifyTelegram, telegramConfigured } from '@/lib/notify';

// رسالة تجريبية للتأكد من إعداد تيليجرام
export const POST = () => handle(async () => {
  await requireAdmin();
  if (!telegramConfigured()) throw new HttpError(400, 'أضف TELEGRAM_BOT_TOKEN و TELEGRAM_CHAT_ID في Cloudflare أولًا');
  const ok = await notifyTelegram('✅ <b>تنبيهات متجر بكت تعمل</b>\nستصلك هنا الطلبات المدفوعة الجديدة وأي فشل في التسليم.');
  if (!ok) throw new HttpError(502, 'تعذّر الإرسال. تأكد من التوكن ومن أنك أرسلت /start للبوت، وأن رقم المحادثة صحيح');
  return NextResponse.json({ ok: true });
});
