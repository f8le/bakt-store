import { test, beforeEach, before } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 's'.repeat(30) });
const ME = { id: 'cccccccc-0000-0000-0000-000000000003' };

type Call = { method: string; url: string; body: any; type: string };
let calls: Call[] = []; let storageFails = false;
globalThis.fetch = (async (url: any, init: any) => {
  const u = decodeURIComponent(String(url));
  calls.push({ method: init?.method ?? 'GET', url: u, body: init?.body, type: new Headers(init?.headers).get('content-type') ?? '' });
  if (u.includes('/storage/v1/object/') && storageFails) return Response.json({ statusCode: '404', error: 'Bucket not found', message: 'Bucket not found' }, { status: 400 });
  if (u.includes('/storage/v1/object/')) return Response.json({ Key: 'k' });
  return new Response(null, { status: 201 });
}) as any;
beforeEach(() => { calls = []; storageFails = false; });

let U: typeof import('../src/lib/uploads'), S: typeof import('../src/lib/schemas');
before(async () => { U = await import('../src/lib/uploads'); S = await import('../src/lib/schemas'); });

const bytes = (...h: number[]) => new Uint8Array([...h, ...new Array(64).fill(0)]);
const JPG = bytes(0xff, 0xd8, 0xff, 0xe0), PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a), GIF = bytes(0x47, 0x49, 0x46, 0x38, 0x39, 0x61);
const WEBP = bytes(0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50);
const blob = (b: Uint8Array, type = 'image/png') => new Blob([b as BlobPart], { type });

test('sniffImage: يتعرف على الصيغ من المحتوى، ويرفض SVG وHTML وغيرها', () => {
  assert.equal(U.sniffImage(JPG)?.type, 'image/jpeg'); assert.equal(U.sniffImage(PNG)?.type, 'image/png');
  assert.equal(U.sniffImage(GIF)?.type, 'image/gif'); assert.equal(U.sniffImage(WEBP)?.type, 'image/webp');
  for (const s of ['<svg onload=alert(1)>', '<html><script>', '%PDF-1.4', 'MZ\x90\x00']) assert.equal(U.sniffImage(new TextEncoder().encode(s)), null, s);
});
test('رفع صورة: اسم عشوائي بامتداد الصيغة الحقيقية (لا اسم الملف الأصلي) + Audit', async () => {
  const url = await U.uploadProductImage(ME, blob(PNG, 'image/jpeg'));      // النوع المُعلن jpeg والحقيقي png
  const up = calls.find((c) => c.url.includes('/storage/v1/object/product-images/'))!;
  assert.match(up.url, /product-images\/products\/[0-9a-f-]{36}\.png$/);
  assert.match(url, /^https:\/\/x\.supabase\.co\/storage\/v1\/object\/public\/product-images\/products\/[0-9a-f-]{36}\.png$/);
  const a = calls.find((c) => c.url.includes('audit_logs'))!;
  assert.equal(JSON.parse(a.body).action, 'image.upload');
});
test('رفع صورة: يرفض ملفًا متنكرًا كصورة، والفارغ، والأكبر من 5MB، وغير الملف — بلا أي رفع', async () => {
  await assert.rejects(U.uploadProductImage(ME, blob(new TextEncoder().encode('<svg onload=alert(1)>'), 'image/png')), (e: any) => e.status === 415);
  await assert.rejects(U.uploadProductImage(ME, blob(new Uint8Array())), (e: any) => e.status === 400);
  await assert.rejects(U.uploadProductImage(ME, blob(new Uint8Array(5 * 1024 * 1024 + 1))), (e: any) => e.status === 413);
  await assert.rejects(U.uploadProductImage(ME, 'not a file'), (e: any) => e.status === 400);
  assert.equal(calls.filter((c) => c.url.includes('/storage/')).length, 0);
});
test('رفع صورة: مكان التخزين غير مُعدّ → رسالة واضحة بلا Audit', async () => {
  storageFails = true;
  await assert.rejects(U.uploadProductImage(ME, blob(JPG)), (e: any) => /006_product_images/.test(e.message));
  assert.equal(calls.filter((c) => c.url.includes('audit_logs')).length, 0);
});
test('ProductInput.images: https فقط، حتى 8، والتعديل الجزئي لا يمسح المعرض', () => {
  const v = { name: 'x', slug: 'x', price_halalas: 100, product_type: 'code' };
  assert.deepEqual(S.ProductInput.parse(v).images, []);
  assert.throws(() => S.ProductInput.parse({ ...v, images: ['http://a.com/x.png'] }));
  assert.throws(() => S.ProductInput.parse({ ...v, images: ['javascript:alert(1)'] }));
  assert.throws(() => S.ProductInput.parse({ ...v, images: new Array(9).fill('https://a.com/x.png') }));
  assert.equal('images' in S.ProductPatch.parse({ name: 'y' }), false);
});
