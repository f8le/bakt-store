import { NextResponse } from 'next/server';
import { handle } from '@/lib/api';
import { HttpError, requirePerm } from '@/lib/auth';
import { UUID_RE } from '@/lib/format';
import { retryFulfillment } from '@/lib/admin-actions';

export const POST = (_: Request, { params }: { params: Promise<{ id: string }> }) => handle(async () => {
  const me = await requirePerm('orders');
  const { id } = await params;
  if (!UUID_RE.test(id)) throw new HttpError(400, 'معرّف غير صالح');
  const result = await retryFulfillment(me, id);
  return NextResponse.json({ ok: true, result: result ?? null });
});
