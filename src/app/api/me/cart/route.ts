import { NextResponse } from 'next/server';
import { handle, noStore } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { userClient } from '@/lib/supabase/server';
import { getCart, putCart } from '@/lib/cart';

export const GET = () => handle(async () => {
  await requireUser();
  return NextResponse.json({ items: await getCart(await userClient()) }, { headers: noStore });
});

export const PUT = (req: Request) => handle(async () => {
  await requireUser();
  return NextResponse.json(await putCart(await userClient(), await req.json().catch(() => null)), { headers: noStore });
});
