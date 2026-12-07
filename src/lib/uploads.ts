import 'server-only';
import { admin } from './supabase/admin';
import { audit } from './audit';
import { HttpError } from './http-error';

export const BUCKET = 'product-images';
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** نوع الصورة من محتواها الفعلي (Magic bytes) وليس من الاسم أو نوع المتصفح. SVG مرفوض (قد يحوي سكربت) */
export function sniffImage(b: Uint8Array): { ext: string; type: string } | null {
  const at = (i: number, ...v: number[]) => v.every((x, k) => b[i + k] === x);
  if (at(0, 0xff, 0xd8, 0xff)) return { ext: 'jpg', type: 'image/jpeg' };
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { ext: 'png', type: 'image/png' };
  if (at(0, 0x47, 0x49, 0x46, 0x38) && (b[4] === 0x37 || b[4] === 0x39) && b[5] === 0x61) return { ext: 'gif', type: 'image/gif' };
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return { ext: 'webp', type: 'image/webp' };
  return null;
}

/** يرفع صورة منتج ويعيد رابطها العام. يُستدعى بعد requireAdmin() فقط */
export async function uploadProductImage(me: { id: string }, file: unknown, folder: 'products' | 'banners' | 'categories' = 'products') {
  if (!(file instanceof Blob)) throw new HttpError(400, 'لم تُرسل صورة');
  if (file.size === 0) throw new HttpError(400, 'الملف فارغ');
  if (file.size > MAX_IMAGE_BYTES) throw new HttpError(413, 'حجم الصورة أكبر من 5 ميجابايت');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) throw new HttpError(415, 'الصيغة غير مدعومة. المسموح: JPG أو PNG أو WEBP أو GIF');
  const path = `${folder}/${crypto.randomUUID()}.${kind.ext}`;   // اسم عشوائي: لا يُستخدم اسم الملف الأصلي
  const store = admin().storage.from(BUCKET);
  const { error } = await store.upload(path, bytes, { contentType: kind.type, upsert: false, cacheControl: '31536000' });
  if (error) {
    if (/bucket not found/i.test(error.message)) throw new HttpError(500, 'مكان تخزين الصور غير مُعدّ. نفّذ 006_product_images.sql في Supabase');
    throw error;
  }
  await audit(me.id, 'image.upload', 'storage', path, { bytes: file.size, type: kind.type });
  return store.getPublicUrl(path).data.publicUrl;
}
