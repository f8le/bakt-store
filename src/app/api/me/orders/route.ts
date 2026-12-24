import { NextResponse } from 'next/server';
import { handle, noStore } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { hideMyOrders } from '@/lib/my-orders';
import { userClient } from '@/lib/supabase/server';

export const DELETE = (req: Request) => handle(async () => {
  await requireUser();
  const body = await req.json().catch(() => null);
  return NextResponse.json(await hideMyOrders(await userClient(), body), { headers: noStore });
});
