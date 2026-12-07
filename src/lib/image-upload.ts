// للمتصفح: ضغط الصورة ثم رفعها عبر /api/admin/uploads (الأدمن فقط)

/** تصغير لأقصى بُعد وتحويل لـ WEBP (يُختار الأصغر). GIF يُرفع كما هو للحفاظ على الحركة */
export async function compressImage(file: File, maxSide = 1600): Promise<Blob> {
  if (file.type === 'image/gif') return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.85));
    return out && out.size < file.size ? out : file;
  } catch { return file; }                              // صيغة لا يفكّها المتصفح: نرسلها والسيرفر يقرر
}

export async function uploadImage(file: File, folder: 'products' | 'banners' | 'categories' = 'products', maxSide = 1600): Promise<string> {
  const fd = new FormData();
  fd.append('file', await compressImage(file, maxSide), file.name);
  fd.append('folder', folder);
  const r = await fetch('/api/admin/uploads', { method: 'POST', body: fd });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error ?? 'تعذّر الرفع');
  return d.url as string;
}
