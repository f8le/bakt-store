import { NextResponse } from 'next/server';
import { handle, noStore } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { userClient } from '@/lib/supabase/server';
import { addToWishlist, listWishlist, removeFromWishlist } from '@/lib/wishlist';

const json = async (req: Request) => req.json().catch(() => null);

export const GET = () => handle(async () => {
  await requireUser();
  return NextResponse.json({ productIds: await listWishlist(await userClient()) }, { headers: noStore });
});

export const POST = (req: Request) => handle(async () => {
  await requireUser();
  return NextResponse.json(await addToWishlist(await userClient(), await json(req)), { headers: noStore });
});

export const DELETE = (req: Request) => handle(async () => {
  await requireUser();
  await removeFromWishlist(await userClient(), await json(req));
  return NextResponse.json({ ok: true }, { headers: noStore });
});
