import 'server-only';

// بريد للعملاء عبر Resend. اختياري: بلا RESEND_API_KEY و EMAIL_FROM لا يُرسل شيء.
// لا يرمي أخطاء أبدًا، ولا يحوي أكواد المنتجات (تبقى داخل الحساب فقط).
export function emailConfigured() {
  return !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY, from = process.env.EMAIL_FROM;
  if (!key || !from || !to) return false;
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject, html }),
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) console.error('email_failed', r.status);
    return r.ok;
  } catch { console.error('email_failed', 'network'); return false; }
}
