import { NextResponse } from 'next/server';
import { handle } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { StaffAdd } from '@/lib/schemas';
import { addStaff } from '@/lib/admin-actions';

export const POST = (req: Request) => handle(async () => {
  const me = await requireAdmin();
  return NextResponse.json({ id: await addStaff(me, StaffAdd.parse(await req.json())) }, { status: 201 });
});
