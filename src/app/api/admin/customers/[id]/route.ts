import { NextResponse } from 'next/server';
import { handle } from '@/lib/api';
import { HttpError, requirePerm } from '@/lib/auth';
import { UUID_RE } from '@/lib/format';
import { CustomerPatch } from '@/lib/schemas';
import { isStaffMember, updateCustomer } from '@/lib/admin-actions';

export const PATCH = (req: Request, { params }: { params: Promise<{ id: string }> }) => handle(async () => {
  const me = await requirePerm('customers');
  const { id } = await params;
  if (!UUID_RE.test(id)) throw new HttpError(400, 'معرّف غير صالح');
  const patch = CustomerPatch.parse(await req.json());
  // الموظف يحظر العملاء فقط: لا يغيّر الأدوار ولا يلمس زملاءه
  if (!me.owner && (patch.role !== undefined || await isStaffMember(id))) throw new HttpError(403, 'هذا الإجراء لصاحب المتجر فقط');
  await updateCustomer(me, id, patch);
  return NextResponse.json({ ok: true });
});
