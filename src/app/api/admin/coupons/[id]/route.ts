import { NextResponse } from 'next/server';
import { handle } from '@/lib/api';
import { HttpError, requirePerm } from '@/lib/auth';
import { UUID_RE } from '@/lib/format';
import { CouponPatch } from '@/lib/schemas';
import { deleteCoupon, setCouponActive } from '@/lib/admin-actions';

type Ctx = { params: Promise<{ id: string }> };
const idOf = async (ctx: Ctx) => { const { id } = await ctx.params; if (!UUID_RE.test(id)) throw new HttpError(400, 'معرّف غير صالح'); return id; };

export const PATCH = (req: Request, ctx: Ctx) => handle(async () => {
  const me = await requirePerm('coupons');
  const id = await idOf(ctx);
  await setCouponActive(me, id, CouponPatch.parse(await req.json()).is_active);
  return NextResponse.json({ ok: true });
});

export const DELETE = (_: Request, ctx: Ctx) => handle(async () => {
  const me = await requirePerm('coupons');
  await deleteCoupon(me, await idOf(ctx));
  return NextResponse.json({ ok: true });
});
