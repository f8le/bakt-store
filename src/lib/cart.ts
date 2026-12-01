import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { z } from 'zod';
import { admin } from './supabase/admin';
import { HttpError } from './http-error';
import { CartPut, QuoteBody, type CheckoutBody } from './schemas';

type Lines = z.infer<typeof CheckoutBody>['items'];

/** شكل السلة الذي تتوقعه دوال قاعدة البيانات */
export const toRpcItems = (items: Lines) => items.map((l) => ({ product_id: l.productId, qty: l.quantity }));

// أخطاء قاعدة البيانات → رسائل عربية للعميل (بلا تفاصيل داخلية)
const ERRORS: [string, number, string][] = [
  ['account_banned', 403, 'حسابك موقوف عن الشراء. تواصل مع الدعم'],
  ['invalid_cart', 400, 'السلة غير صالحة'],
  ['product_unavailable', 404, 'أحد المنتجات لم يعد متاحًا، احذفه من السلة'],
  ['out_of_stock', 409, 'أحد المنتجات غير متوفر بالكمية المطلوبة'],
  ['below_minimum', 400, 'أقل مبلغ للطلب 1 ر.س'],
  ['coupon_invalid', 400, 'الكوبون غير صحيح'],
  ['coupon_expired', 400, 'انتهت صلاحية الكوبون'],
  ['coupon_used_up', 400, 'انتهت استخدامات هذا الكوبون'],
  ['coupon_already_used', 400, 'استخدمت هذا الكوبون من قبل'],
  ['coupon_not_applicable', 400, 'الكوبون لا ينطبق على منتجات سلتك'],
];
export const couponMessage = (code: string | null | undefined) => (code ? ERRORS.find(([k]) => k === code)?.[2] ?? 'الكوبون غير صالح' : null);

export function cartError(e: { message?: string } | null): never {
  const hit = ERRORS.find(([k]) => e?.message?.includes(k));
  if (hit) throw new HttpError(hit[1], hit[2]);
  throw e;
}

export type Quote = {
  lines: { product_id: string; name: string | null; qty: number; unit_price: number | null; line_total: number | null; available: boolean; in_stock: boolean }[];
  subtotal: number; discount: number; total: number; coupon?: { code: string; error: string | null; message: string | null };
};

/** معاينة السلة والخصم (لا تُنشئ طلبًا) */
export async function quoteCart(userId: string, body: unknown): Promise<Quote> {
  const { items, couponCode } = QuoteBody.parse(body);
  const { data, error } = await admin().rpc('quote_cart', { p_user_id: userId, p_items: toRpcItems(items), p_coupon: couponCode ?? null });
  if (error) cartError(error);
  const q = data as Quote;
  if (q.coupon) q.coupon.message = couponMessage(q.coupon.error);
  return q;
}

// ===== السلة المحفوظة في الحساب (عميل المستخدم: RLS يقيّد بـ auth.uid()) =====
export async function getCart(sb: SupabaseClient) {
  const { data, error } = await sb.from('cart_items').select('product_id,quantity').order('updated_at');
  if (error) throw error;
  return (data ?? []).map((r: { product_id: string; quantity: number }) => ({ productId: r.product_id, quantity: r.quantity }));
}

/** يستبدل السلة بالكامل. المنتجات غير المعروضة تُسقط بصمت */
export async function putCart(sb: SupabaseClient, body: unknown) {
  const { items } = CartPut.parse(body);
  const ids = items.map((l) => l.productId);
  let live: string[] = [];
  if (ids.length) {
    const { data, error } = await sb.from('storefront_products').select('id').in('id', ids);
    if (error) throw error;
    live = (data ?? []).map((r: { id: string }) => r.id);
  }
  const keep = items.filter((l) => live.includes(l.productId));
  // حذف ثم إدراج (الـ upsert يتطلب صلاحية تعديل product_id وهي ممنوعة عمدًا)
  const { error: e1 } = await sb.from('cart_items').delete().not('product_id', 'is', null);
  if (e1) throw e1;
  if (keep.length) {
    const { error } = await sb.from('cart_items').insert(keep.map((l) => ({ product_id: l.productId, quantity: l.quantity })));
    if (error) throw error;
  }
  return { items: keep };
}
