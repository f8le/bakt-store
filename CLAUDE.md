# BAKT | بكت — متجر منتجات واشتراكات رقمية

Next.js 15 (App Router) + TypeScript + Tailwind 4 + Supabase (Auth/Postgres/RLS) + Moyasar، منشور على Cloudflare Workers عبر OpenNext. الواجهة عربية RTL بثيم داكن.

## قواعد لا تُكسر
- **لا تثق بالعميل:** الأسعار والمبالغ والحالات تُحسب وتُقرأ من قاعدة البيانات فقط. أي body من الواجهة يمر بـ Zod `.strict()` (`src/lib/schemas.ts`).
- **الدفع:** لا يُعتبر الطلب مدفوعًا إلا عبر `/api/webhooks/moyasar` ← إعادة جلب الدفعة من Moyasar API ← `process_paid_payment` (ذرية ومتعددة الحماية من التكرار). لا تعرض نجاحًا في الواجهة إلا من حالة الطلب في DB.
- **الأسرار:** `SUPABASE_SERVICE_ROLE_KEY` ومفاتيح Moyasar السرية Server-side فقط (`src/lib/supabase/admin.ts` يحمل `server-only`). لا تضع أسرارًا في الكود أو الـ commits.
- **الصلاحيات:** كل API إداري يبدأ بـ `requireAdmin()`، وكل صفحة إدارة بـ `requireAdminPage()`. العميل العادي يرى 404.
- **RLS:** مفعّل على كل الجداول. الدوال الحساسة `security definer` بـ `search_path` ثابت وصلاحية التنفيذ لـ `service_role` فقط. أي migration جديد يسحب الصلاحيات صراحةً (`revoke ... from public, anon, authenticated`).
- **CSRF:** `src/middleware.ts` يرفض الطلبات المغيّرة للبيانات من Origin آخر. الـ Webhook مستثنى ومحمي بالسر.
- **الحذف ناعم** (`deleted_at`) للمنتجات والتصنيفات، و`audit_logs` للإضافة فقط ولا تُسجَّل فيه أسرار.

## البنية
- `supabase/migrations/` — `001_init.sql` (الجداول، RLS، الطلب/الدفع/التسليم)، `002_admin.sql` (دوال الإدارة). أي تغيير = ملف migration جديد مرقّم، لا تعديل للقديم.
- `src/lib/` — env (تحقق كسول من المتغيرات)، auth، schemas، payments (واجهة `PaymentProvider` + Moyasar)، admin-actions/admin-data.
- `src/components/ui/` و`src/components/motion/` — نظام الحركة والمكوّنات المشتركة (Toast, Dialog, Skeletons, Stepper...).
- `src/app/globals.css` — رموز الهوية والحركة. المكوّنات داخل `@layer components` كي تغلبها أدوات Tailwind. لون الخلفية اسمه `canvas` (وليس `base` لأنه يتعارض مع `text-base`). للنص البنفسجي استخدم `text-link` لا `text-glow`.

## الحركة
CSS فقط (transform/opacity)، بلا مكتبات حركة. احترم `prefers-reduced-motion` (موجود في آخر globals.css). المحتوى لا ينتظر الحركة ويعمل بدون JavaScript. Hover فقط على `(hover: hover)`.

## الاختبارات (شغّلها بعد أي تعديل)
- `npm run typecheck`
- `npm run test:app` — اختبارات الوحدات (Node test runner).
- قاعدة البيانات: `supabase/tests/security.sh` (Postgres + `supabase_shim.sql`) أو `sql_editor_tests.sql` من Supabase SQL Editor. **أي تغيير في SQL يتطلب إضافة اختبارات هنا.**
- المتصفح: `tests/browser/ui_test.py` (Playwright + `mock-supabase.js`). عند إضافة جداول/دوال جديدة حدّث الـ mock.
- البناء لـ Cloudflare: `npx opennextjs-cloudflare build`.

## النشر
الدفع إلى `main` يبني وينشر تلقائيًا على Cloudflare. اعمل على فرع منفصل وادمج بعد نجاح الاختبارات. التفاصيل في `DEPLOY.md`.
