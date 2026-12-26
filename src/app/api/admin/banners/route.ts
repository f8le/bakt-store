import { NextResponse } from 'next/server';
import { handle } from '@/lib/api';
import { requirePerm } from '@/lib/auth';
import { SlideInput } from '@/lib/schemas';
import { createSlide } from '@/lib/admin-actions';

export const POST = (req: Request) => handle(async () => {
  const me = await requirePerm('banner');
  const id = await createSlide(me, SlideInput.parse(await req.json()));
  return NextResponse.json({ id }, { status: 201 });
});
