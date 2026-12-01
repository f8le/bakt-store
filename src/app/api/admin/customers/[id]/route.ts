import { NextResponse } from 'next/server';
import { handle } from '@/lib/api';
import { HttpError, requireAdmin } from '@/lib/auth';
import { UUID_RE } from '@/lib/format';
import { CustomerPatch } from '@/lib/schemas';
import { updateCustomer } from '@/lib/admin-actions';

export const PATCH = (req: Request, { params }: { params: Promise<{ id: string }> }) => handle(async () => {
  const me = await requireAdmin();
  const { id } = await params;
  if (!UUID_RE.test(id)) throw new HttpError(400, 'معرّف غير صالح');
  await updateCustomer(me, id, CustomerPatch.parse(await req.json()));
  return NextResponse.json({ ok: true });
});
