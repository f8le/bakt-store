import { NextResponse } from 'next/server';
import { handle } from '@/lib/api';
import { HttpError, can, requirePerm } from '@/lib/auth';
import { MAX_IMAGE_BYTES, uploadProductImage } from '@/lib/uploads';

export const POST = (req: Request) => handle(async () => {
  const me = await requirePerm('products', 'banner');
  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > MAX_IMAGE_BYTES + 64 * 1024) throw new HttpError(413, 'حجم الصورة أكبر من 5 ميجابايت');
  const form = await req.formData().catch(() => null);
  if (!form) throw new HttpError(400, 'طلب غير صالح');
  const f = form.get('folder');
  const folder = f === 'banners' || f === 'categories' ? f : 'products';   // قائمة ثابتة: لا مسارات من العميل
  if (!can(me, folder === 'banners' ? 'banner' : 'products')) throw new HttpError(403, 'غير مصرح لك بهذه العملية');
  const url = await uploadProductImage(me, form.get('file'), folder);
  return NextResponse.json({ url }, { status: 201 });
});
