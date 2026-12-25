import { NextResponse } from 'next/server';
import { handle } from '@/lib/api';
import { listCategories, listProducts } from '@/lib/storefront';

export const dynamic = 'force-dynamic';

/** قائمة خفيفة يحمّلها المتصفح مرة عند فتح البحث، ثم يبحث فيها محليًا مع كل حرف */
export const GET = () => handle(async () => {
  const [products, categories] = await Promise.all([listProducts({ limit: 200 }), listCategories()]);
  const names = new Map(categories.map((c) => [c.id, c.name]));
  return NextResponse.json({
    products: products.map((p) => ({
      id: p.id, slug: p.slug, name: p.name, image: p.image_url, price: p.price_halalas, inStock: p.in_stock,
      category: p.category_id ? names.get(p.category_id) ?? null : null, duration: p.duration, description: p.description?.slice(0, 300) ?? null,
    })),
    categories: categories.map((c) => ({ slug: c.slug, name: c.name })),
  }, { headers: { 'Cache-Control': 'public, max-age=60' } });
});
