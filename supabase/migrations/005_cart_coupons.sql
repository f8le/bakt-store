-- ============ السلة وعناصر الطلب والكوبونات ============
-- الطلب أصبح يحوي عدة منتجات (order_items). أعمدة orders القديمة تبقى للتوافق:
--   product_id = أول منتج، product_name = ملخص، quantity = مجموع الوحدات، unit_price_halalas = للطلب ذي المنتج الواحد فقط.
-- الأسعار والخصم تُحسب داخل قاعدة البيانات فقط، ولا يُقبل أي مبلغ من العميل.

-- ---------- الكوبونات (مبلغ ثابت) ----------
create table coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9_-]{3,30}$'),       -- يُخزَّن بأحرف كبيرة
  amount_halalas int not null check (amount_halalas between 100 and 10000000),
  expires_at timestamptz,                                              -- null = بلا انتهاء
  max_uses int check (max_uses > 0),                                   -- null = بلا حد
  once_per_customer boolean not null default false,
  applies_to_all boolean not null default true,                        -- false = منتجات coupon_products فقط
  is_active boolean not null default true,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger t_coupons_u before update on coupons for each row execute function set_updated_at();
create table coupon_products (
  coupon_id uuid not null references coupons(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  primary key (coupon_id, product_id)
);

-- ---------- الطلبات ----------
alter table orders drop constraint orders_quantity_check;
alter table orders add constraint orders_quantity_check check (quantity between 1 and 50);
alter table orders alter column unit_price_halalas drop not null;
alter table orders add column subtotal_halalas int, add column discount_halalas int not null default 0,
  add column coupon_id uuid references coupons(id), add column coupon_code text;
update orders set subtotal_halalas = total_halalas;
alter table orders alter column subtotal_halalas set not null;
alter table orders add constraint orders_amounts_check
  check (discount_halalas >= 0 and total_halalas = subtotal_halalas - discount_halalas and total_halalas >= 0);
create index orders_coupon_idx on orders (coupon_id, payment_status) where coupon_id is not null;

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id),
  product_id uuid not null references products(id),
  product_name text not null,                                          -- Snapshot
  quantity int not null check (quantity between 1 and 5),
  unit_price_halalas int not null check (unit_price_halalas >= 0),
  line_total_halalas int not null,
  unique (order_id, product_id),
  check (line_total_halalas = unit_price_halalas * quantity)
);
create index order_items_product_idx on order_items (product_id);
insert into order_items (order_id, product_id, product_name, quantity, unit_price_halalas, line_total_halalas)
select id, product_id, product_name, quantity, unit_price_halalas, unit_price_halalas * quantity from orders;

-- ---------- السلة المحفوظة في الحساب ----------
create table cart_items (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  quantity int not null check (quantity between 1 and 5),
  updated_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create function cart_limit() returns trigger language plpgsql as $$
begin
  if exists (select 1 from cart_items where user_id = new.user_id and product_id = new.product_id) then return new; end if;
  if (select count(*) from cart_items where user_id = new.user_id) >= 10 then raise exception 'cart_full'; end if;
  return new;
end $$;
create trigger cart_limit before insert on cart_items for each row execute function cart_limit();

-- ---------- حساب السلة (مشترك بين المعاينة وإنشاء الطلب) ----------
-- p_items: [{"product_id": uuid, "qty": 1..5}] من 1 إلى 10 منتجات مختلفة
create function cart_lines(p_items jsonb)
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
           (select count(*) from inventory_items i where i.product_id = p.id and i.status = 'available') >= (e->>'qty')::int
    from jsonb_array_elements(p_items) with ordinality as x(e, ord)
    left join products p on p.id = (e->>'product_id')::uuid and p.is_active and p.deleted_at is null
    order by ord;
end $$;

-- تقييم الكوبون: يعيد الخصم أو سبب الرفض. الاستخدام = طلبات مدفوعة + معلّقة خلال آخر 30 دقيقة (حجز)
create function coupon_eval(p_user_id uuid, p_code text, p_items jsonb, out coupon_id uuid, out discount int, out err text)
language plpgsql stable security definer set search_path = public as $$
declare c coupons; subtotal int; eligible int; used int;
begin
  discount := 0;
  select * into c from coupons where code = upper(btrim(p_code)) and is_active;
  if not found then err := 'coupon_invalid'; return; end if;
  coupon_id := c.id;
  if c.expires_at is not null and c.expires_at <= now() then err := 'coupon_expired'; return; end if;
  if c.max_uses is not null then
    select count(*) into used from orders o where o.coupon_id = c.id
      and (o.payment_status = 'paid' or (o.payment_status = 'pending' and o.created_at > now() - interval '30 minutes'));
    if used >= c.max_uses then err := 'coupon_used_up'; return; end if;
  end if;
  if c.once_per_customer and exists (select 1 from orders o where o.coupon_id = c.id and o.user_id = p_user_id
      and (o.payment_status = 'paid' or (o.payment_status = 'pending' and o.created_at > now() - interval '30 minutes'))) then
    err := 'coupon_already_used'; return;
  end if;
  select sum(l.line_total), sum(l.line_total) filter (where c.applies_to_all or exists
           (select 1 from coupon_products cp where cp.coupon_id = c.id and cp.product_id = l.product_id))
    into subtotal, eligible from cart_lines(p_items) l;
  -- الخصم لا يتجاوز قيمة المنتجات المشمولة، ويبقى الإجمالي ≥ 1 ر.س (حد بوابة الدفع)
  discount := least(c.amount_halalas, coalesce(eligible, 0), subtotal - 100);
  if discount <= 0 then discount := 0; err := 'coupon_not_applicable'; end if;
end $$;

-- معاينة السلة (للصفحة): لا تُنشئ شيئًا
create function quote_cart(p_user_id uuid, p_items jsonb, p_coupon text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare lines jsonb; subtotal int; ce record;
begin
  select coalesce(jsonb_agg(jsonb_build_object('product_id', l.product_id, 'name', l.name, 'qty', l.qty,
           'unit_price', l.unit_price, 'line_total', l.line_total, 'available', l.name is not null, 'in_stock', coalesce(l.in_stock, false))), '[]'),
         coalesce(sum(l.line_total), 0)
    into lines, subtotal from cart_lines(p_items) l;
  if nullif(btrim(coalesce(p_coupon, '')), '') is null then
    return jsonb_build_object('lines', lines, 'subtotal', subtotal, 'discount', 0, 'total', subtotal);
  end if;
  select * into ce from coupon_eval(p_user_id, p_coupon, p_items);
  return jsonb_build_object('lines', lines, 'subtotal', subtotal, 'discount', ce.discount, 'total', subtotal - ce.discount,
    'coupon', jsonb_build_object('code', upper(btrim(p_coupon)), 'error', ce.err));
end $$;

-- إنشاء طلب من السلة: ذري + Idempotent. يقفل صف الكوبون حتى لا يتجاوز الحد تحت التزامن.
-- السطور تُقرأ مرة واحدة في متغير، فالعناصر والمجموع من نفس اللقطة حتى لو تغيّر سعر أثناء التنفيذ.
create function create_cart_order(p_user_id uuid, p_items jsonb, p_coupon text, p_idem text)
returns orders language plpgsql security definer set search_path = public as $$
declare o orders; lines jsonb; n int; subtotal int; units int; first jsonb; ce record; cid uuid; disc int := 0;
begin
  select * into o from orders where user_id = p_user_id and idempotency_key = p_idem;
  if found then return o; end if;
  select jsonb_agg(to_jsonb(l)) into lines from cart_lines(p_items) l;
  if exists (select 1 from jsonb_array_elements(lines) e where e->>'name' is null) then raise exception 'product_unavailable'; end if;
  if exists (select 1 from jsonb_array_elements(lines) e where not (e->>'in_stock')::boolean) then raise exception 'out_of_stock'; end if;
  select count(*), sum((e->>'line_total')::int), sum((e->>'qty')::int) into n, subtotal, units from jsonb_array_elements(lines) e;
  first := lines->0;
  if subtotal < 100 then raise exception 'below_minimum'; end if;
  if nullif(btrim(coalesce(p_coupon, '')), '') is not null then
    perform 1 from coupons where code = upper(btrim(p_coupon)) for update;   -- تسلسل استخدامات الكوبون
    select * into ce from coupon_eval(p_user_id, p_coupon, p_items);
    if ce.err is not null then raise exception '%', ce.err; end if;
    cid := ce.coupon_id; disc := ce.discount;
  end if;
  begin
    insert into orders (user_id, product_id, product_name, quantity, unit_price_halalas, subtotal_halalas, discount_halalas,
                        total_halalas, coupon_id, coupon_code, idempotency_key)
    values (p_user_id, (first->>'product_id')::uuid,
            case when n = 1 then first->>'name' else left(first->>'name', 80) || ' + ' || (n - 1) || ' أخرى' end, units,
            case when n = 1 then (first->>'unit_price')::int end, subtotal, disc, subtotal - disc,
            cid, case when cid is not null then upper(btrim(p_coupon)) end, p_idem)
    returning * into o;
  exception when unique_violation then                        -- ضغطتان متزامنتان بنفس المفتاح: نعيد الطلب الفائز
    select * into o from orders where user_id = p_user_id and idempotency_key = p_idem;
    return o;
  end;
  insert into order_items (order_id, product_id, product_name, quantity, unit_price_halalas, line_total_halalas)
  select o.id, (e->>'product_id')::uuid, e->>'name', (e->>'qty')::int, (e->>'unit_price')::int, (e->>'line_total')::int
  from jsonb_array_elements(lines) e;
  if cid is not null then
    insert into audit_logs (action, entity, entity_id, meta) values ('coupon.applied', 'order', o.id::text,
      jsonb_build_object('coupon', o.coupon_code, 'discount', o.discount_halalas));
  end if;
  return o;
end $$;

-- التوافق: الشراء المباشر لمنتج واحد يمر بنفس المسار
create or replace function create_order(p_user_id uuid, p_product_id uuid, p_qty int, p_idem text)
returns orders language sql security definer set search_path = public as $$
  select * from create_cart_order(p_user_id, jsonb_build_array(jsonb_build_object('product_id', p_product_id, 'qty', p_qty)), null, p_idem) $$;

-- التسليم الذري لكل عناصر الطلب: إما الكل أو لا شيء (لا تسليم جزئي)
create or replace function fulfill_order(p_order_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare o orders; it record; ids uuid[]; got uuid[]; total_units int := 0;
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
      update orders set fulfillment_status = 'failed' where id = o.id;
      insert into audit_logs (action, entity, entity_id, meta) values ('fulfillment.failed','order',o.id::text,
        jsonb_build_object('reason','no_stock','product_id',it.product_id));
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

-- منتجات العميل: اسم المنتج وتعليماته حسب العنصر المسلَّم (وليس أول منتج في الطلب)
create or replace function my_deliveries()
returns table (order_id uuid, product_name text, secret text, instructions text, delivered_at timestamptz)
language sql stable security definer set search_path = public as $$
  select o.id, coalesce(oi.product_name, p.name), i.secret, p.delivery_instructions, d.delivered_at
  from deliveries d
  join orders o on o.id = d.order_id and o.user_id = auth.uid() and o.payment_status = 'paid'
  join inventory_items i on i.id = d.inventory_item_id
  join products p on p.id = i.product_id
  left join order_items oi on oi.order_id = o.id and oi.product_id = i.product_id
  order by d.delivered_at desc $$;

-- الأكثر مبيعًا من عناصر الطلبات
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
        where p.deleted_at is null group by p.id, p.name
        having count(i.id) filter (where i.status = 'available') <= 5 order by 3, 2 limit 10) t), '[]')
  ) $$;

-- كوبونات لوحة الإدارة مع عدد الاستخدامات
create function admin_coupons()
returns table (id uuid, code text, amount_halalas int, expires_at timestamptz, max_uses int, once_per_customer boolean,
               applies_to_all boolean, is_active boolean, created_at timestamptz, used_paid bigint, product_names text[])
language sql stable security definer set search_path = public as $$
  select c.id, c.code, c.amount_halalas, c.expires_at, c.max_uses, c.once_per_customer, c.applies_to_all, c.is_active, c.created_at,
         (select count(*) from orders o where o.coupon_id = c.id and o.payment_status = 'paid'),
         (select array_agg(p.name order by p.name) from coupon_products cp join products p on p.id = cp.product_id where cp.coupon_id = c.id)
  from coupons c order by c.created_at desc $$;

-- التقييم: الشراء يُعرف من عناصر الطلب (طلب السلة قد يحوي المنتج وليس أوله)
drop policy reviews_insert on product_reviews;
create policy reviews_insert on product_reviews for insert to authenticated with check (
  user_id = auth.uid()
  and exists (select 1 from storefront_products s where s.id = product_id)
  and exists (select 1 from order_items oi join orders o on o.id = oi.order_id
              where o.user_id = auth.uid() and o.payment_status = 'paid' and oi.product_id = product_reviews.product_id)
);

-- ---------- RLS والصلاحيات ----------
alter table coupons enable row level security;
alter table coupon_products enable row level security;
alter table order_items enable row level security;
alter table cart_items enable row level security;
revoke all on coupons, coupon_products, order_items, cart_items from anon, authenticated;   -- الكوبونات: السيرفر فقط

create policy order_items_select on order_items for select to authenticated
  using (exists (select 1 from orders o where o.id = order_id and (o.user_id = auth.uid() or is_admin())));
grant select on order_items to authenticated;                                          -- لا كتابة

create policy cart_select on cart_items for select to authenticated using (user_id = auth.uid());
create policy cart_insert on cart_items for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from storefront_products s where s.id = product_id));
create policy cart_update on cart_items for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy cart_delete on cart_items for delete to authenticated using (user_id = auth.uid());
grant select, delete on cart_items to authenticated;
grant insert (product_id, quantity) on cart_items to authenticated;
grant update (quantity) on cart_items to authenticated;

revoke all on function cart_lines(jsonb), coupon_eval(uuid, text, jsonb), quote_cart(uuid, jsonb, text),
  create_cart_order(uuid, jsonb, text, text), create_order(uuid, uuid, int, text), fulfill_order(uuid),
  admin_stats(), admin_coupons(), cart_limit() from public, anon, authenticated;
grant execute on function my_deliveries() to authenticated;
