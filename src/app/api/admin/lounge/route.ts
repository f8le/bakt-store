import { NextResponse } from 'next/server';
import { handle } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { LoungeAction } from '@/lib/schemas';
import { loungeAction } from '@/lib/admin-actions';

export const POST = (req: Request) => handle(async () => {
  const me = await requireAdmin();
  return NextResponse.json(await loungeAction(me, LoungeAction.parse(await req.json())));
});
