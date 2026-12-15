-- ============ المخزون: إغلاق البيع يدويًا، حد تنبيه لكل منتج، ملاحظة الدفعة، إضافة تتخطى المكرر ============
-- آمن لإعادة التشغيل.
alter table products add column if not exists sales_paused boolean not null default false,
  add column if not exists low_stock_threshold int not null default 5;
alter table inventory_items add column if not exists batch_note text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_low_stock_threshold_check') then
    alter table products add constraint products_low_stock_threshold_check check (low_stock_threshold between 0 and 100000);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'inventory_batch_note_check') then
    alter table inventory_items add constraint inventory_batch_note_check check (char_length(batch_note) <= 80);
  end if;
end $$;

-- المتجر: المنتج المُغلق يبقى ظاهرًا لكن «غير متوفر» (in_stock = false). عمود sales_paused في النهاية
create or replace view storefront_products as
select p.id, p.slug, p.name, p.description, p.image_url, p.price_halalas, p.compare_at_halalas,
       p.duration, p.product_type, p.features, p.category_id,
       not p.sales_paused and exists (select 1 from inventory_items i where i.product_id = p.id and i.status = 'available') as in_stock,
       (select round(avg(r.rating), 1) from product_reviews r where r.product_id = p.id) as rating_avg,
       (select count(*)::int from product_reviews r where r.product_id = p.id) as rating_count,
       p.images,
       p.sales_paused
from products p where p.is_active and p.deleted_at is null;

-- السلة والطلب: المنتج المُغلق = غير متوفر (يُرفض الطلب بـ out_of_stock)
create or replace function cart_lines(p_items jsonb)
returns table (product_id uuid, name text, qty int, unit_price int, line_total int, in_stock boolean)
language plpgsql stable security definer set search_path = public as $$
declare n int; bad int;
begin
  if jsonb_typeof(p_items) <> 'array' then raise exception 'invalid_cart'; end if;
  n := jsonb_array_length(p_items);
  if n < 1 or n > 10 then raise exception 'invalid_cart: size check'; end if;
  select count(*) into bad from jsonb_array_elements(p_items) e
   where case when jsonb_typeof(e) <> 'object' or jsonb_typeof(e->'qty') <> 'number' then true
              else (e->>'qty')::numeric not in (1,2,3,4,5) end
      or coalesce(e->>'product_id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  if bad > 0 then raise exception 'invalid_cart: quantity check'; end if;
  if (select count(distinct e->>'product_id') from jsonb_array_elements(p_items) e) <> n then raise exception 'invalid_cart: duplicate'; end if;
  return query
    select p.id, p.name, (e->>'qty')::int, p.price_halalas, p.price_halalas * (e->>'qty')::int,
           not p.sales_paused and
           (select count(*) from inventory_items i where i.product_id = p.id and i.status = 'available') >= (e->>'qty')::int
    from jsonb_array_elements(p_items) with ordinality as x(e, ord)
    left join products p on p.id = (e->>'product_id')::uuid and p.is_active and p.deleted_at is null
    order by ord;
end $$;

-- إضافة مخزون: تتخطى المكرر (داخل الدفعة أو الموجود مسبقًا) بدل رفض الدفعة كلها. يعيد عدد المُضاف
create or replace function add_inventory_items(p_product uuid, p_items text[], p_note text, p_actor uuid)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not exists (select 1 from products where id = p_product and deleted_at is null) then raise exception 'product_not_found'; end if;
  insert into inventory_items (product_id, secret, batch_note, created_by)
  select p_product, s, nullif(btrim(p_note), ''), p_actor from (select distinct unnest(p_items) as s) x where btrim(s) <> ''
  on conflict (product_id, md5(secret)) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- ملخص المخزون للإدارة
create or replace function admin_inventory_v2()
returns table (product_id uuid, name text, image_url text, is_active boolean, sales_paused boolean, low_stock_threshold int,
               available bigint, sold bigint, sold_30d bigint, last_added_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.image_url, p.is_active, p.sales_paused, p.low_stock_threshold,
         count(i.id) filter (where i.status = 'available'),
         count(i.id) filter (where i.status = 'sold'),
         count(i.id) filter (where i.status = 'sold' and i.sold_at > now() - interval '30 days'),
         max(i.created_at)
  from products p left join inventory_items i on i.product_id = p.id
  where p.deleted_at is null group by p.id order by p.name $$;

-- لوحة التحكم: «مخزون منخفض» حسب حد كل منتج (المنتجات المُغلقة يدويًا مستثناة)
create or replace function admin_stats() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'sales_halalas', coalesce((select sum(total_halalas) from orders where payment_status = 'paid'), 0),
    'orders_total', (select count(*) from orders),
    'orders_paid', (select count(*) from orders where payment_status = 'paid'),
    'orders_pending', (select count(*) from orders where payment_status = 'pending'),
    'orders_new_24h', (select count(*) from orders where created_at > now() - interval '24 hours'),
    'fulfillment_failed', (select count(*) from orders where payment_status = 'paid' and fulfillment_status = 'failed'),
    'customers', (select count(*) from profiles where role = 'customer'),
    'top_products', coalesce((select jsonb_agg(t) from (
        select oi.product_name, sum(oi.quantity)::int as qty, sum(oi.line_total_halalas)::bigint as revenue
        from order_items oi join orders o on o.id = oi.order_id where o.payment_status = 'paid'
        group by oi.product_id, oi.product_name order by qty desc limit 5) t), '[]'),
    'low_stock', coalesce((select jsonb_agg(t) from (
        select p.id, p.name, count(i.id) filter (where i.status = 'available')::int as available
        from products p left join inventory_items i on i.product_id = p.id
        where p.deleted_at is null and p.is_active and not p.sales_paused group by p.id, p.name, p.low_stock_threshold
        having count(i.id) filter (where i.status = 'available') <= p.low_stock_threshold order by 3, 2 limit 10) t), '[]')
  ) $$;

revoke all on function cart_lines(jsonb), add_inventory_items(uuid, text[], text, uuid), admin_inventory_v2(), admin_stats()
  from public, anon, authenticated;
