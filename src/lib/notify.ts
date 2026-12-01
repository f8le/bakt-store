import 'server-only';

// تنبيهات تيليجرام للأدمن. اختيارية: إن لم يُضف TELEGRAM_BOT_TOKEN و TELEGRAM_CHAT_ID لا يُرسل شيء.
// لا تُرمى أخطاء أبدًا: فشل التنبيه يجب ألا يُفشل الدفع أو الـ Webhook.

export const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function telegramConfigured() {
  return !!(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
}

/** يرسل رسالة (HTML محدود). يعيد true عند النجاح */
export async function notifyTelegram(html: string): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return false;
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text: html.slice(0, 4000), parse_mode: 'HTML', disable_web_page_preview: true }),
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) console.error('telegram_failed', r.status);   // الحالة فقط، بلا التوكن
    return r.ok;
  } catch { console.error('telegram_failed', 'network'); return false; }
}
