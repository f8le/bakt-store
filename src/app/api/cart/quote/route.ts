import { NextResponse } from 'next/server';
import { handle, noStore } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { quoteCart } from '@/lib/cart';

// معاينة المجموع والخصم. للمسجّلين فقط (يقلّل تخمين أكواد الكوبونات، ويلزم لشرط «مرة لكل عميل»)
export const POST = (req: Request) => handle(async () => {
  const user = await requireUser();
  return NextResponse.json(await quoteCart(user.id, await req.json().catch(() => null)), { headers: noStore });
});
