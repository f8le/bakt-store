-- ============ معرض صور المنتجات ============
-- image_url تبقى الصورة الرئيسية، و images صور إضافية (حتى 8) بروابط https فقط.
alter table products add column images text[] not null default '{}';
create function valid_image_urls(a text[]) returns boolean language sql immutable as $$
  select cardinality(a) <= 8 and array_position(a, null) is null
     and coalesce((select bool_and(u ~ '^https://[^\s]+$' and char_length(u) <= 500) from unnest(a) u), true) $$;
alter table products add constraint products_images_check check (valid_image_urls(images));
revoke all on function valid_image_urls(text[]) from public, anon, authenticated;

-- إضافة الصور للمتجر العام (عمود جديد في النهاية فقط)
create or replace view storefront_products as
select p.id, p.slug, p.name, p.description, p.image_url, p.price_halalas, p.compare_at_halalas,
       p.duration, p.product_type, p.features, p.category_id,
       exists (select 1 from inventory_items i where i.product_id = p.id and i.status = 'available') as in_stock,
       (select round(avg(r.rating), 1) from product_reviews r where r.product_id = p.id) as rating_avg,
       (select count(*)::int from product_reviews r where r.product_id = p.id) as rating_count,
       p.images
from products p where p.is_active and p.deleted_at is null;

-- مكان تخزين الصور في Supabase Storage: قراءة عامة، والرفع من السيرفر فقط (service_role بعد التحقق من الأدمن).
-- لا سياسات كتابة لـ anon/authenticated، فلا يستطيع أي عميل الرفع أو الحذف مباشرة.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
    on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
  end if;
end $$;
