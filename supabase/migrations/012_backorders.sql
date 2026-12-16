-- ============ البيع بلا مخزون (تسليم يدوي) ============
-- منتج «يُباع بلا مخزون»: يُسلَّم فورًا إن توفر المخزون، وإلا يبقى قابلًا للشراء وينتظر الطلب (fulfillment = pending)
-- حتى يضيف الأدمن الكود للمخزون، فيُسلَّم تلقائيًا للأقدم أولًا. آمن لإعادة التشغيل.
alter table products add column if not exists allow_backorder boolean not null default false,
  add column if not exists backorder_eta text not null default 'خلال 24 ساعة';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_backorder_eta_check') then
    alter table products add constraint products_backorder_eta_check check (char_length(backorder_eta) between 1 and 40);
  end if;
end $$;

-- المتجر: in_stock = قابل للشراء. أعمدة جديدة في النهاية: has_stock (تسليم فوري) و allow_backorder و backorder_eta
create or replace view storefront_products as
select p.id, p.slug, p.name, p.description, p.image_url, p.price_halalas, p.compare_at_halalas,
       p.duration, p.product_type, p.features, p.category_id,
       not p.sales_paused and (p.allow_backorder or exists (select 1 from inventory_items i where i.product_id = p.id and i.status = 'available')) as in_stock,
       (select round(avg(r.rating), 1) from product_reviews r where r.product_id = p.id) as rating_avg,
       (select count(*)::int from product_reviews r where r.product_id = p.id) as rating_count,
       p.images,
       p.sales_paused,
       exists (select 1 from inventory_items i where i.product_id = p.id and i.status = 'available') as has_stock,
       p.allow_backorder,
       p.backorder_eta
from products p where p.is_active and p.deleted_at is null;

-- السلة: منتج البيع بلا مخزون قابل للشراء بأي كمية (1..5)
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
           not p.sales_paused and (p.allow_backorder or
           (select count(*) from inventory_items i where i.product_id = p.id and i.status = 'available') >= (e->>'qty')::int)
    from jsonb_array_elements(p_items) with ordinality as x(e, ord)
    left join products p on p.id = (e->>'product_id')::uuid and p.is_active and p.deleted_at is null
    order by ord;
end $$;

-- التسليم: الكل أو لا شيء. نقص منتج «يُباع بلا مخزون» = ينتظر (pending)، ونقص غيره = فشل
create or replace function fulfill_order(p_order_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare o orders; it record; ids uuid[]; got uuid[]; total_units int := 0; backorder boolean;
begin
  select * into o from orders where id = p_order_id for update;
  if o.payment_status <> 'paid' then raise exception 'not_paid'; end if;
  if o.fulfillment_status = 'fulfilled' then return; end if;
  ids := '{}';
  for it in select product_id, quantity from order_items where order_id = o.id order by product_id loop
    select array_agg(id) into got from (
      select id from inventory_items where product_id = it.product_id and status = 'available'
      order by created_at limit it.quantity for update skip locked) s;
    if coalesce(array_length(got, 1), 0) < it.quantity then
      select allow_backorder into backorder from products where id = it.product_id;
      if coalesce(backorder, false) then
        if o.fulfillment_status <> 'pending' then update orders set fulfillment_status = 'pending' where id = o.id; end if;
        insert into audit_logs (action, entity, entity_id, meta) values ('fulfillment.awaiting_stock','order',o.id::text,
          jsonb_build_object('product_id',it.product_id));
      else
        update orders set fulfillment_status = 'failed' where id = o.id;
        insert into audit_logs (action, entity, entity_id, meta) values ('fulfillment.failed','order',o.id::text,
          jsonb_build_object('reason','no_stock','product_id',it.product_id));
      end if;
      return;
    end if;
    ids := ids || got; total_units := total_units + it.quantity;
  end loop;
  if total_units = 0 then raise exception 'order_has_no_items'; end if;
  update inventory_items set status='sold', order_id=o.id, sold_at=now() where id = any(ids);
  insert into deliveries (order_id, inventory_item_id) select o.id, unnest(ids);
  update orders set fulfillment_status = 'fulfilled' where id = o.id;
  insert into audit_logs (action, entity, entity_id, meta) values ('fulfillment.done','order',o.id::text,jsonb_build_object('count',total_units));
end $$;

-- بعد إضافة مخزون: تسليم الطلبات المنتظرة لهذا المنتج بالأقدم أولًا، والتوقف عند أول طلب لا يكفيه المخزون (عدالة الدور).
-- يعيد معرّفات الطلبات التي سُلّمت (لإبلاغ العملاء)
create or replace function fulfill_waiting_orders(p_product uuid) returns uuid[]
language plpgsql security definer set search_path = public as $$
declare oid uuid; done uuid[] := '{}'; st fulfillment_status;
begin
  for oid in
    select o.id from orders o
    where o.payment_status = 'paid' and o.fulfillment_status in ('pending', 'failed')
      and exists (select 1 from order_items oi where oi.order_id = o.id and oi.product_id = p_product)
    order by o.created_at
  loop
    perform fulfill_order(oid);
    select fulfillment_status into st from orders where id = oid;
    if st <> 'fulfilled' then exit; end if;
    done := done || oid;
  end loop;
  return done;
end $$;

-- عدد الطلبات المدفوعة المنتظرة لكل منتج (للإدارة)
create or replace function admin_waiting_orders()
returns table (product_id uuid, orders bigint, units bigint)
language sql stable security definer set search_path = public as $$
  select oi.product_id, count(distinct o.id), sum(oi.quantity)
  from orders o join order_items oi on oi.order_id = o.id
  where o.payment_status = 'paid' and o.fulfillment_status = 'pending'
  group by oi.product_id $$;

revoke all on function cart_lines(jsonb), fulfill_order(uuid), fulfill_waiting_orders(uuid), admin_waiting_orders()
  from public, anon, authenticated;
