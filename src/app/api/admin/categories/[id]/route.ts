import { NextResponse } from 'next/server';
import { handle } from '@/lib/api';
import { HttpError, requirePerm } from '@/lib/auth';
import { UUID_RE } from '@/lib/format';
import { CategoryPatch } from '@/lib/schemas';
import { deleteCategory, updateCategory } from '@/lib/admin-actions';

type Ctx = { params: Promise<{ id: string }> };
const idOf = async (ctx: Ctx) => { const { id } = await ctx.params; if (!UUID_RE.test(id)) throw new HttpError(400, 'معرّف غير صالح'); return id; };

export const PATCH = (req: Request, ctx: Ctx) => handle(async () => {
  const me = await requirePerm('products');
  await updateCategory(me, await idOf(ctx), CategoryPatch.parse(await req.json()));
  return NextResponse.json({ ok: true });
});

export const DELETE = (_: Request, ctx: Ctx) => handle(async () => {
  const me = await requirePerm('products');
  await deleteCategory(me, await idOf(ctx));
  return NextResponse.json({ ok: true });
});
