import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { HttpError } from './http-error';
import { WishlistAdd, WishlistRemove } from './schemas';

// كل الدوال تُستدعى بعميل المستخدم (userClient): الـ RLS يقيّد كل شيء بـ auth.uid()

export async function listWishlist(sb: SupabaseClient): Promise<string[]> {
  const { data, error } = await sb.from('wishlist_items').select('product_id').order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((r: { product_id: string }) => r.product_id);
}

/** يضيف منتجًا أو أكثر (دمج مفضلة الزائر). المنتجات غير المعروضة تُتجاهل بدل إفشال الدمج كله. */
export async function addToWishlist(sb: SupabaseClient, body: unknown) {
  const { productIds } = WishlistAdd.parse(body);
  const ids = [...new Set(productIds)];
  // نُبقي فقط المنتجات المعروضة حاليًا (سياسة RLS ترفض غيرها، فنتجنب فشل الدفعة كاملة)
  const { data: live, error: e1 } = await sb.from('storefront_products').select('id').in('id', ids);
  if (e1) throw e1;
  const valid = (live ?? []).map((r: { id: string }) => r.id);
  if (valid.length === 0) return { added: 0 };
  const { error } = await sb.from('wishlist_items')
    .upsert(valid.map((product_id) => ({ product_id })), { onConflict: 'user_id,product_id', ignoreDuplicates: true });
  if (error) {
    if (error.message?.includes('wishlist_full')) throw new HttpError(409, 'المفضلة ممتلئة (الحد 100 منتج)');
    throw error;
  }
  return { added: valid.length };
}

export async function removeFromWishlist(sb: SupabaseClient, body: unknown) {
  const { productId } = WishlistRemove.parse(body);
  const { error } = await sb.from('wishlist_items').delete().eq('product_id', productId);
  if (error) throw error;
}
