import 'server-only';
import { createClient } from '@supabase/supabase-js';

const sb = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });

export type Product = {
  id: string; slug: string; name: string; description: string | null; image_url: string | null;
  price_halalas: number; compare_at_halalas: number | null; duration: string | null; product_type: string;
  features: unknown; category_id: string | null; in_stock: boolean;
  rating_avg: number | null; rating_count: number; images: string[] | null;
  has_stock: boolean; allow_backorder: boolean; backorder_eta: string;
};
export type Category = { id: string; slug: string; name: string; image_url: string | null };

const COLS = 'id,slug,name,description,image_url,price_halalas,compare_at_halalas,duration,product_type,features,category_id,in_stock,rating_avg,rating_count,images,has_stock,allow_backorder,backorder_eta';

export async function listCategories(): Promise<Category[]> {
  const { data } = await sb().from('categories').select('id,slug,name,image_url').order('sort_order').order('created_at');
  return (data ?? []) as Category[];
}

export async function listProducts(opts: { q?: string; categoryId?: string; limit?: number } = {}): Promise<Product[]> {
  let q = sb().from('storefront_products').select(COLS).order('name').limit(opts.limit ?? 60);
  if (opts.q) q = q.ilike('name', `%${opts.q.slice(0, 50).replace(/[\\%_]/g, '\\$&')}%`);
  if (opts.categoryId) q = q.eq('category_id', opts.categoryId);
  const { data } = await q;
  return (data ?? []) as Product[];
}

export async function getProduct(slug: string): Promise<Product | null> {
  if (!/^[a-z0-9-]{1,100}$/i.test(slug)) return null;
  const { data } = await sb().from('storefront_products').select(COLS).eq('slug', slug).maybeSingle();
  return (data as Product | null) ?? null;
}

/** منتجات بمعرّفاتها (لصفحة المفضلة). المعرّفات يجب أن تكون UUID متحقَّقًا منها مسبقًا. */
export async function getProductsByIds(ids: string[]): Promise<Product[]> {
  if (ids.length === 0) return [];
  const { data } = await sb().from('storefront_products').select(COLS).in('id', ids.slice(0, 100));
  return (data ?? []) as Product[];
}

export type PublicSlide = { id: string; title: string; subtitle: string | null; badge: string | null; image_url: string | null; button_text: string | null; button_link: string | null;
  placement: 'hero' | 'section'; after_category_id: string | null; text_align: 'start' | 'center'; show_text: boolean };
/** شرائح البانر المفعّلة (RLS يُظهر المفعّلة فقط) */
export async function listSlides(): Promise<PublicSlide[]> {
  const { data } = await sb().from('banner_slides').select('id,title,subtitle,badge,image_url,button_text,button_link,placement,after_category_id,text_align,show_text').order('sort_order').order('created_at').limit(40);
  return (data ?? []) as PublicSlide[];
}

export type PublicReview = { id: string; rating: number; comment: string | null; created_at: string; edited: boolean; reviewer: string };

export async function listReviews(productId: string): Promise<PublicReview[]> {
  const { data } = await sb().from('public_reviews').select('id,rating,comment,created_at,edited,reviewer')
    .eq('product_id', productId).order('created_at', { ascending: false }).limit(50);
  return (data ?? []) as PublicReview[];
}

export const featureList = (f: unknown): string[] => (Array.isArray(f) ? f.filter((x): x is string => typeof x === 'string').slice(0, 12) : []);
