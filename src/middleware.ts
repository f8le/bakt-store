import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';

// الطلب مقبول إن جاء من نفس الموقع الذي يخدمه (أو من العنوان المضبوط). موقع آخر لا يستطيع انتحال ذلك من المتصفح
function originAllowed(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, '');
  const host = req.headers.get('host');
  return origin === req.nextUrl.origin || (!!configured && origin === configured) || (!!host && origin === `${req.nextUrl.protocol}//${host}`);
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  // حماية CSRF: الطلبات المغيّرة للبيانات يجب أن تأتي من موقعنا (الـ Webhook مستثنى ويُحمى بالتوقيع)
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && pathname.startsWith('/api/') && !pathname.startsWith('/api/webhooks/')) {
    if (!originAllowed(req)) {
      return NextResponse.json({ error: 'طلب غير مسموح' }, { status: 403 });
    }
  }
  let res = NextResponse.next({ request: req });
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(), process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim(), {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll(list: { name: string; value: string; options: CookieOptions }[]) {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  await sb.auth.getUser(); // تجديد الجلسة. الحماية الفعلية للمسارات تتم داخل كل Route/Page
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('X-Frame-Options', 'DENY');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  return res;
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
