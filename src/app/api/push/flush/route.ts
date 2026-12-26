import { NextResponse } from 'next/server';
import { flushPush } from '@/lib/push';

// يستدعيه المتصفح بعد رد أو تحدٍّ. لا مدخلات له: يرسل فقط ما حجزته القاعدة، وكل إشعار مرة واحدة
export async function POST() { await flushPush(); return new NextResponse(null, { status: 204 }); }
