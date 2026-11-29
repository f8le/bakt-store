import { NextResponse } from 'next/server';
import { z } from 'zod';
import { handle } from '@/lib/api';
import { getProductsByIds } from '@/lib/storefront';

// عام: يعيد بيانات المتجر العامة فقط (نفس storefront_products) لعرض مفضلة الزائر
const Ids = z.array(z.string().uuid()).max(100);

export const GET = (req: Request) => handle(async () => {
  const raw = new URL(req.url).searchParams.get('ids') ?? '';
  const ids = Ids.parse(raw ? [...new Set(raw.split(','))] : []);
  return NextResponse.json({ products: await getProductsByIds(ids) }, { headers: { 'Cache-Control': 'no-store' } });
});
