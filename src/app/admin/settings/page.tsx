import { getSettingsAdmin, requireAdminPage } from '@/lib/admin-data';
import { telegramConfigured } from '@/lib/notify';
import { SITE } from '@/lib/site';
import SettingsForm, { TelegramTest } from '@/components/SettingsForm';

export const dynamic = 'force-dynamic';
export default async function Settings() {
  await requireAdminPage('/admin/settings');
  const s = await getSettingsAdmin();
  const tg = telegramConfigured();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">الإعدادات</h1>
      <SettingsForm initial={s} defaults={{ whatsapp: SITE.whatsapp, email: SITE.email, tagline: SITE.tagline }} />

      <section className="card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold">تنبيهات تيليجرام</h2>
          <span className={`rounded-full px-2 py-0.5 text-xs ${tg ? 'bg-green-50 text-green-700' : 'bg-neutral-100 text-neutral-500'}`}>{tg ? 'مُفعّلة' : 'غير مُعدّة'}</span>
        </div>
        <p className="text-sm text-neutral-600">رسالة فورية عند كل طلب مدفوع، أو فشل تسليم، أو دفعة بمبلغ غير مطابق.</p>
        {tg ? <TelegramTest /> : (
          <ol className="list-inside list-decimal space-y-1.5 text-sm text-neutral-700">
            <li>في تيليجرام افتح <b dir="ltr">@BotFather</b> وأرسل <code dir="ltr">/newbot</code> واختر اسمًا، وانسخ <b>التوكن</b> الذي يعطيك إياه.</li>
            <li>افتح البوت الجديد وأرسل له أي رسالة (مثل <code dir="ltr">/start</code>).</li>
            <li>افتح <b dir="ltr">@userinfobot</b> وانسخ رقم <b>Id</b> الخاص بك (هذا رقم المحادثة).</li>
            <li>في Cloudflare ← Workers ← bakt-store ← Settings ← Variables and Secrets أضف كـ <b>Secret</b>: <code dir="ltr">TELEGRAM_BOT_TOKEN</code> (التوكن) و <code dir="ltr">TELEGRAM_CHAT_ID</code> (الرقم).</li>
            <li>حدّث هذه الصفحة ثم اضغط «إرسال رسالة تجريبية».</li>
          </ol>
        )}
      </section>
    </div>
  );
}
