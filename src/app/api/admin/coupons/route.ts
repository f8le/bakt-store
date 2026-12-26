import { NextResponse } from 'next/server';
import { handle } from '@/lib/api';
import { requirePerm } from '@/lib/auth';
import { CouponInput } from '@/lib/schemas';
import { createCoupon } from '@/lib/admin-actions';

export const POST = (req: Request) => handle(async () => {
  const me = await requirePerm('coupons');
  const id = await createCoupon(me, CouponInput.parse(await req.json()));
  return NextResponse.json({ id }, { status: 201 });
});
