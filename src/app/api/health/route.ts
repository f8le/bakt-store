import { NextResponse } from 'next/server';
import { ENV_NAMES, env } from '@/lib/env';

// فحص إعداد النشر: يعرض أسماء المتغيرات الناقصة/غير الصالحة فقط، ولا يعرض أي قيمة أبدًا
export async function GET(req: Request) {
  const e = env() as Record<string, string>;
  const missing: string[] = [];
  for (const n of ENV_NAMES) { try { void e[n]; } catch { missing.push(n); } }
  const built = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, '');
  return NextResponse.json(
    { ok: missing.length === 0, missing, siteUrlMatchesThisSite: built === new URL(req.url).origin },
    { status: missing.length ? 503 : 200, headers: { 'Cache-Control': 'no-store' } },
  );
}
