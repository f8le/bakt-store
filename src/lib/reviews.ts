import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { HttpError } from './http-error';
import { ReviewInput } from './schemas';

// تُستدعى بعميل المستخدم (userClient): الـ RLS يتحقق من الملكية ومن الشراء

export type MyReview = { rating: number; comment: string | null };

/** هل يحق للمستخدم التقييم (لديه طلب مدفوع للمنتج)؟ وتقييمه الحالي إن وُجد */
export async function reviewState(sb: SupabaseClient, userId: string, productId: string) {
  const [{ data: paid }, { data: mine }] = await Promise.all([
    // عناصر الطلبات (طلب السلة قد يحوي المنتج وليس أوله). RLS يقيّدها بطلبات المستخدم
    sb.from('order_items').select('id,orders!inner(user_id,payment_status)').eq('product_id', productId)
      .eq('orders.user_id', userId).eq('orders.payment_status', 'paid').limit(1),
    sb.from('product_reviews').select('rating,comment').eq('product_id', productId).maybeSingle(),
  ]);
  return { canReview: !!paid?.length, mine: (mine as MyReview | null) ?? null };
}

/** يضيف تقييمًا أو يعدّل تقييم المستخدم الحالي للمنتج */
export async function saveReview(sb: SupabaseClient, body: unknown) {
  const { productId, rating, comment } = ReviewInput.parse(body);
  // تعديل أولًا (السياسة تقصره على تقييمه هو)، وإن لم يوجد ننشئ واحدًا
  const { data: updated, error: e1 } = await sb.from('product_reviews').update({ rating, comment }).eq('product_id', productId).select('id');
  if (e1) { if (e1.message?.includes('account_banned')) throw new HttpError(403, 'حسابك موقوف عن كتابة التقييمات'); throw e1; }
  if (updated?.length) return { created: false };
  const { error } = await sb.from('product_reviews').insert({ product_id: productId, rating, comment });
  if (error) {
    if (error.code === '42501') throw new HttpError(403, 'يمكنك تقييم المنتجات التي اشتريتها فقط');
    if (error.message?.includes('account_banned')) throw new HttpError(403, 'حسابك موقوف عن كتابة التقييمات');
    if (error.code === '23505') return { created: false };   // سباق: أُنشئ للتو من طلب آخر
    throw error;
  }
  return { created: true };
}
