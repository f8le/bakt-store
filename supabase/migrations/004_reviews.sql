-- ============ تقييمات المنتجات ============
-- تقييم واحد لكل عميل لكل منتج، ولمن اشترى المنتج (طلب مدفوع) فقط. يُنشر مباشرة.
-- العميل يعدّل تقييمه فقط (لا يحذفه)، والأدمن يحذف أي تقييم عبر السيرفر (service_role).
create table product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  user_id uuid not null default auth.uid() references profiles(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text check (char_length(comment) between 1 and 500),   -- اختياري
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, user_id)
);
create index reviews_product_idx on product_reviews (product_id, created_at desc);
create trigger reviews_updated_at before update on product_reviews for each row execute function set_updated_at();

alter table product_reviews enable row level security;
revoke all on product_reviews from anon, authenticated;

-- العميل يقرأ تقييماته فقط من الجدول (العامة تقرأ من public_reviews بلا user_id)
create policy reviews_select on product_reviews for select to authenticated using (user_id = auth.uid());
create policy reviews_insert on product_reviews for insert to authenticated with check (
  user_id = auth.uid()
  and exists (select 1 from storefront_products s where s.id = product_id)
  and exists (select 1 from orders o where o.user_id = auth.uid() and o.product_id = product_reviews.product_id and o.payment_status = 'paid')
);
create policy reviews_update on product_reviews for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select on product_reviews to authenticated;
grant insert (product_id, rating, comment) on product_reviews to authenticated;   -- user_id من auth.uid() فقط
grant update (rating, comment) on product_reviews to authenticated;              -- لا تغيير للمنتج أو المالك

-- العرض العام: بلا user_id أو بريد، والاسم الأول فقط
create view public_reviews as
select r.id, r.product_id, r.rating, r.comment, r.created_at, r.updated_at > r.created_at + interval '1 minute' as edited,
       coalesce(nullif(split_part(trim(p.full_name), ' ', 1), ''), 'عميل') as reviewer
from product_reviews r join profiles p on p.id = r.user_id
join products pr on pr.id = r.product_id and pr.is_active and pr.deleted_at is null;
grant select on public_reviews to anon, authenticated;

-- إضافة متوسط التقييم وعدده للمتجر (أعمدة جديدة في النهاية فقط)
create or replace view storefront_products as
select p.id, p.slug, p.name, p.description, p.image_url, p.price_halalas, p.compare_at_halalas,
       p.duration, p.product_type, p.features, p.category_id,
       exists (select 1 from inventory_items i where i.product_id = p.id and i.status = 'available') as in_stock,
       (select round(avg(r.rating), 1) from product_reviews r where r.product_id = p.id) as rating_avg,
       (select count(*)::int from product_reviews r where r.product_id = p.id) as rating_count
from products p where p.is_active and p.deleted_at is null;
