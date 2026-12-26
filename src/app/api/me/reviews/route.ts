import { NextResponse } from 'next/server';
import { handle, noStore } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { userClient } from '@/lib/supabase/server';
import { saveReview } from '@/lib/reviews';
import { flushPush } from '@/lib/push';

export const POST = (req: Request) => handle(async () => {
  await requireUser();
  const body = await req.json().catch(() => null);
  const done = await saveReview(await userClient(), body);
  if (done.created) await flushPush();
  return NextResponse.json(done, { headers: noStore });
});
