-- اختبارات السلة والكوبونات وعناصر الطلب. التشغيل بعد 001..005 (مع supabase_shim.sql):
--   psql -v ON_ERROR_STOP=1 -d t -f cart_coupons_tests.sql   → "CART/COUPONS: ALL PASS" أو يتوقف عند أول فشل
-- اختبار التزامن الحقيقي (طلبات متوازية على كوبون محدود) في cart_coupons_concurrency.sh
begin;
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a@t'), ('bbbbbbbb-0000-0000-0000-000000000002', 'b@t'), ('cccccccc-0000-0000-0000-000000000003', 'c@t');
insert into products (id, slug, name, price_halalas, product_type, is_active) values
  ('11111111-0000-0000-0000-000000000001', 'p1', 'نتفلكس', 3000, 'code', true),
  ('22222222-0000-0000-0000-000000000002', 'p2', 'شاهد', 2000, 'code', true),
  ('33333333-0000-0000-0000-000000000003', 'p3', 'موقوف', 1000, 'code', false),
  ('44444444-0000-0000-0000-000000000004', 'p4', 'بلا مخزون', 1000, 'code', true),
  ('55555555-0000-0000-0000-000000000005', 'p5', 'رخيص', 50, 'code', true);
insert into inventory_items (product_id, secret) select '11111111-0000-0000-0000-000000000001', 'P1-' || g from generate_series(1, 30) g;
insert into inventory_items (product_id, secret) select '22222222-0000-0000-0000-000000000002', 'P2-' || g from generate_series(1, 30) g;
insert into inventory_items (product_id, secret) select '55555555-0000-0000-0000-000000000005', 'P5-' || g from generate_series(1, 5) g;
insert into coupons (id, code, amount_halalas) values ('c0000000-0000-0000-0000-000000000001', 'SAVE10', 1000);
insert into coupons (id, code, amount_halalas, applies_to_all) values ('c0000000-0000-0000-0000-000000000002', 'SHAHID5', 500, false);
insert into coupon_products values ('c0000000-0000-0000-0000-000000000002', '22222222-0000-0000-0000-000000000002');
insert into coupons (code, amount_halalas, expires_at) values ('OLD', 500, now() - interval '1 day');
insert into coupons (code, amount_halalas, is_active) values ('OFF', 500, false);
insert into coupons (code, amount_halalas) values ('HUGE', 1000000);
insert into coupons (id, code, amount_halalas, max_uses) values ('c0000000-0000-0000-0000-000000000006', 'ONCE', 500, 1);
insert into coupons (code, amount_halalas, once_per_customer) values ('PERCUST', 500, true);

create function pg_temp.as_user(u text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u, true), set_config('role', 'authenticated', true) $$;
create function pg_temp.expect_error(q text, pattern text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm ~* pattern then return; end if;
    raise exception 'FAIL (خطأ غير متوقع "%"): %', sqlerrm, label;
  end;
  raise exception 'FAIL (لم يُرفض): %', label;
end $$;
create function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAIL: %', label; end if; end $$;
create function pg_temp.items(variadic x text[]) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('product_id', split_part(v, ':', 1), 'qty', split_part(v, ':', 2)::int)) from unnest(x) v $$;
grant execute on all functions in schema pg_temp to anon, authenticated;
create temp table r (k text primary key, id uuid);
grant all on r to authenticated;

-- ===== 1) طلب بعدة منتجات: الأسعار والمجموع من قاعدة البيانات =====
insert into r select 'multi', id from create_cart_order('aaaaaaaa-0000-0000-0000-000000000001',
  pg_temp.items('11111111-0000-0000-0000-000000000001:2', '22222222-0000-0000-0000-000000000002:1'), null, 'k-multi');
select pg_temp.check((select subtotal_halalas = 8000 and discount_halalas = 0 and total_halalas = 8000 and quantity = 3
  and product_name = 'نتفلكس + 1 أخرى' and unit_price_halalas is null from orders where id = (select id from r where k = 'multi')), 'مجموع طلب متعدد');
select pg_temp.check((select count(*) = 2 and sum(line_total_halalas) = 8000 from order_items where order_id = (select id from r where k = 'multi')), 'عناصر الطلب');
-- حقل سعر مدسوس في السلة يُتجاهل
select pg_temp.check((select total_halalas = 3000 from create_cart_order('aaaaaaaa-0000-0000-0000-000000000001',
  '[{"product_id":"11111111-0000-0000-0000-000000000001","qty":1,"unit_price":1,"price":1,"total":1}]', null, 'k-inject')), 'تجاهل سعر العميل');
-- نفس مفتاح Idempotency = نفس الطلب حتى لو تغيّرت السلة
select pg_temp.check((select id from create_cart_order('aaaaaaaa-0000-0000-0000-000000000001',
  pg_temp.items('22222222-0000-0000-0000-000000000002:5'), null, 'k-multi')) = (select id from r where k = 'multi'), 'Idempotency');
-- create_order القديمة تعمل وتُنشئ عنصرًا
insert into r select 'legacy', id from create_order('aaaaaaaa-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 2, 'k-legacy');
select pg_temp.check((select count(*) = 1 and sum(quantity) = 2 from order_items where order_id = (select id from r where k = 'legacy')), 'create_order القديمة');

-- ===== 2) سلال غير صالحة =====
select pg_temp.expect_error($q$select create_cart_order('aaaaaaaa-0000-0000-0000-000000000001', '[]', null, 'x1')$q$, 'invalid_cart', 'سلة فارغة');
select pg_temp.expect_error($q$select create_cart_order('aaaaaaaa-0000-0000-0000-000000000001', '{}', null, 'x2')$q$, 'invalid_cart', 'ليست مصفوفة');
select pg_temp.expect_error($q$select create_cart_order('aaaaaaaa-0000-0000-0000-000000000001',
  (select jsonb_agg(jsonb_build_object('product_id', gen_random_uuid(), 'qty', 1)) from generate_series(1, 11)), null, 'x3')$q$, 'invalid_cart', '11 منتجًا');
select pg_temp.expect_error(format($q$select create_cart_order('aaaaaaaa-0000-0000-0000-000000000001', '[{"product_id":"11111111-0000-0000-0000-000000000001","qty":%s}]', null, 'x4')$q$, v), 'invalid_cart', 'كمية ' || v)
  from unnest(array['0', '6', '1.5', '"2"', '-1', 'null', '"x"']) v;
select pg_temp.expect_error($q$select create_cart_order('aaaaaaaa-0000-0000-0000-000000000001', '[{"product_id":"x","qty":1}]', null, 'x5')$q$, 'invalid_cart', 'معرّف غير UUID');
select pg_temp.expect_error($q$select create_cart_order('aaaaaaaa-0000-0000-0000-000000000001', '[1]', null, 'x5b')$q$, 'invalid_cart', 'عنصر ليس كائنًا');
select pg_temp.expect_error($q$select create_cart_order('aaaaaaaa-0000-0000-0000-000000000001',
  pg_temp.items('11111111-0000-0000-0000-000000000001:1', '11111111-0000-0000-0000-000000000001:1'), null, 'x6')$q$, 'duplicate', 'منتج مكرر');
select pg_temp.expect_error($q$select create_cart_order('aaaaaaaa-0000-0000-0000-000000000001',
  pg_temp.items('11111111-0000-0000-0000-000000000001:1', '33333333-0000-0000-0000-000000000003:1'), null, 'x7')$q$, 'product_unavailable', 'منتج موقوف');
select pg_temp.expect_error($q$select create_cart_order('aaaaaaaa-0000-0000-0000-000000000001',
  pg_temp.items('11111111-0000-0000-0000-000000000001:1', '44444444-0000-0000-0000-000000000004:1'), null, 'x8')$q$, 'out_of_stock', 'منتج بلا مخزون');
select pg_temp.expect_error($q$select create_cart_order('aaaaaaaa-0000-0000-0000-000000000001',
  pg_temp.items('55555555-0000-0000-0000-000000000005:1'), null, 'x9')$q$, 'below_minimum', 'أقل من 1 ر.س');
select pg_temp.check((select count(*) = 0 from orders where idempotency_key like 'x%'), 'لا طلبات من السلال المرفوضة');

-- ===== 3) الكوبونات =====
select pg_temp.check((select discount_halalas = 1000 and total_halalas = 4000 and coupon_code = 'SAVE10' from create_cart_order('aaaaaaaa-0000-0000-0000-000000000001',
  pg_temp.items('11111111-0000-0000-0000-000000000001:1', '22222222-0000-0000-0000-000000000002:1'), '  save10 ', 'c1')), 'كوبون عام (أحرف صغيرة ومسافات)');
select pg_temp.check((select discount_halalas = 500 and total_halalas = 4500 from create_cart_order('aaaaaaaa-0000-0000-0000-000000000001',
  pg_temp.items('11111111-0000-0000-0000-000000000001:1', '22222222-0000-0000-0000-000000000002:1'), 'SHAHID5', 'c2')), 'كوبون منتج محدد');
select pg_temp.expect_error($q$select create_cart_order('aaaaaaaa-0000-0000-0000-000000000001', pg_temp.items('11111111-0000-0000-0000-000000000001:1'), 'SHAHID5', 'c3')$q$,
  'coupon_not_applicable', 'كوبون منتج غير موجود في السلة');
select pg_temp.check((select total_halalas = 100 and discount_halalas = 2900 from create_cart_order('aaaaaaaa-0000-0000-0000-000000000001',
  pg_temp.items('11111111-0000-0000-0000-000000000001:1'), 'HUGE', 'c4')), 'الخصم لا ينزل بالإجمالي تحت 1 ر.س');
select pg_temp.expect_error($q$select create_cart_order('aaaaaaaa-0000-0000-0000-000000000001', pg_temp.items('11111111-0000-0000-0000-000000000001:1'), 'OLD', 'c5')$q$, 'coupon_expired', 'منتهي');
select pg_temp.expect_error($q$select create_cart_order('aaaaaaaa-0000-0000-0000-000000000001', pg_temp.items('11111111-0000-0000-0000-000000000001:1'), 'OFF', 'c6')$q$, 'coupon_invalid', 'موقوف');
select pg_temp.expect_error($q$select create_cart_order('aaaaaaaa-0000-0000-0000-000000000001', pg_temp.items('11111111-0000-0000-0000-000000000001:1'), 'NOPE', 'c7')$q$, 'coupon_invalid', 'غير موجود');
select pg_temp.expect_error($q$select create_cart_order('aaaaaaaa-0000-0000-0000-000000000001', pg_temp.items('11111111-0000-0000-0000-000000000001:1'), $$' OR 1=1--$$, 'c7b')$q$, 'coupon_invalid', 'حقن في الكود');
-- حد الاستخدام: الطلب المعلّق يحجز 30 دقيقة، وبعدها يتحرر
insert into r select 'once', id from create_cart_order('aaaaaaaa-0000-0000-0000-000000000001', pg_temp.items('11111111-0000-0000-0000-000000000001:1'), 'ONCE', 'c8');
select pg_temp.expect_error($q$select create_cart_order('bbbbbbbb-0000-0000-0000-000000000002', pg_temp.items('11111111-0000-0000-0000-000000000001:1'), 'ONCE', 'c9')$q$, 'coupon_used_up', 'تجاوز الحد بطلب معلّق');
update orders set created_at = now() - interval '31 minutes' where id = (select id from r where k = 'once');
select pg_temp.check((select coupon_code = 'ONCE' from create_cart_order('bbbbbbbb-0000-0000-0000-000000000002', pg_temp.items('11111111-0000-0000-0000-000000000001:1'), 'ONCE', 'c10')), 'الحجز المنتهي يتحرر');
-- المدفوع يُحسب دائمًا
update orders set payment_status = 'paid', created_at = now() - interval '2 days' where idempotency_key = 'c10';
select pg_temp.expect_error($q$select create_cart_order('cccccccc-0000-0000-0000-000000000003', pg_temp.items('11111111-0000-0000-0000-000000000001:1'), 'ONCE', 'c11')$q$, 'coupon_used_up', 'المدفوع يُحسب');
-- مرة لكل عميل
select pg_temp.check((select coupon_code = 'PERCUST' from create_cart_order('aaaaaaaa-0000-0000-0000-000000000001', pg_temp.items('11111111-0000-0000-0000-000000000001:1'), 'PERCUST', 'c12')), 'أول استخدام للعميل');
select pg_temp.expect_error($q$select create_cart_order('aaaaaaaa-0000-0000-0000-000000000001', pg_temp.items('22222222-0000-0000-0000-000000000002:1'), 'PERCUST', 'c13')$q$, 'coupon_already_used', 'استخدام ثانٍ لنفس العميل');
select pg_temp.check((select coupon_code = 'PERCUST' from create_cart_order('bbbbbbbb-0000-0000-0000-000000000002', pg_temp.items('11111111-0000-0000-0000-000000000001:1'), 'PERCUST', 'c14')), 'عميل آخر يستخدمه');
-- المعاينة تطابق الإنشاء ولا تُنشئ شيئًا
select pg_temp.check((select (q->>'subtotal')::int = 5000 and (q->>'discount')::int = 1000 and (q->>'total')::int = 4000 and q->'coupon'->>'error' is null
  from quote_cart('cccccccc-0000-0000-0000-000000000003', pg_temp.items('11111111-0000-0000-0000-000000000001:1', '22222222-0000-0000-0000-000000000002:1'), 'save10') q), 'المعاينة');
select pg_temp.check((select q->'coupon'->>'error' = 'coupon_expired' and (q->>'total')::int = 3000 from quote_cart(null, pg_temp.items('11111111-0000-0000-0000-000000000001:1'), 'OLD') q), 'المعاينة بكوبون منتهٍ');

-- ===== 4) الدفع والتسليم =====
-- المبلغ المطلوب هو الإجمالي بعد الخصم؛ الدفع بالمبلغ قبل الخصم مرفوض
select pg_temp.check((select process_paid_payment(id, 'pay_sub', 5000, 'SAR', 'evt_sub', 'payment_paid') = 'amount_mismatch' from orders where idempotency_key = 'c1'), 'مبلغ قبل الخصم مرفوض');
select pg_temp.check((select process_paid_payment(id, 'pay_c1', 4000, 'SAR', 'evt_c1', 'payment_paid') = 'ok' from orders where idempotency_key = 'c1'), 'دفع بالمبلغ المخصوم');
select pg_temp.check((select count(*) = 2 from deliveries where order_id = (select id from orders where idempotency_key = 'c1')), 'تسليم كل منتجات السلة');
select pg_temp.check((select process_paid_payment(id, 'pay_m', 8000, 'SAR', 'evt_m', 'payment_paid') = 'ok' from orders where id = (select id from r where k = 'multi')), 'دفع الطلب المتعدد');
select pg_temp.check((select count(*) filter (where i.product_id = '11111111-0000-0000-0000-000000000001') = 2
                          and count(*) filter (where i.product_id = '22222222-0000-0000-0000-000000000002') = 1
  from deliveries d join inventory_items i on i.id = d.inventory_item_id where d.order_id = (select id from r where k = 'multi')), 'الكمية الصحيحة لكل منتج');
-- منتجاتي تُظهر اسم المنتج الصحيح لكل عنصر
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.check((select count(*) filter (where product_name = 'شاهد') = 1 and count(*) filter (where product_name = 'نتفلكس') = 2
  from my_deliveries() where order_id = (select id from r where k = 'multi')), 'my_deliveries بأسماء العناصر');
reset role;
-- الكل أو لا شيء: نقص منتج واحد يُفشل التسليم ولا يُسلَّم شيء
insert into r select 'short', id from create_cart_order('cccccccc-0000-0000-0000-000000000003',
  pg_temp.items('11111111-0000-0000-0000-000000000001:1', '22222222-0000-0000-0000-000000000002:2'), null, 'k-short');
update inventory_items set status = 'void' where product_id = '22222222-0000-0000-0000-000000000002' and status = 'available'
  and id not in (select id from inventory_items where product_id = '22222222-0000-0000-0000-000000000002' and status = 'available' order by created_at limit 1);
select pg_temp.check((select process_paid_payment(id, 'pay_s', 7000, 'SAR', 'evt_s', 'payment_paid') = 'ok' from orders where id = (select id from r where k = 'short')), 'دفع طلب ناقص المخزون');
select pg_temp.check((select fulfillment_status = 'failed' from orders where id = (select id from r where k = 'short')), 'التسليم فشل');
select pg_temp.check((select count(*) = 0 from deliveries where order_id = (select id from r where k = 'short')), 'لا تسليم جزئي');
select pg_temp.check((select count(*) = 0 from inventory_items where order_id = (select id from r where k = 'short')), 'المخزون لم يُحجز');

-- ===== 5) الصلاحيات =====
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.expect_error($q$select create_cart_order('aaaaaaaa-0000-0000-0000-000000000001', pg_temp.items('11111111-0000-0000-0000-000000000001:1'), null, 'h1')$q$, 'permission denied', 'العميل يستدعي create_cart_order');
select pg_temp.expect_error($q$select quote_cart('aaaaaaaa-0000-0000-0000-000000000001', pg_temp.items('11111111-0000-0000-0000-000000000001:1'), 'SAVE10')$q$, 'permission denied', 'العميل يستدعي quote_cart');
select pg_temp.expect_error($q$select * from coupon_eval('aaaaaaaa-0000-0000-0000-000000000001', 'SAVE10', '[]')$q$, 'permission denied', 'العميل يستدعي coupon_eval');
select pg_temp.expect_error($q$select * from cart_lines('[]')$q$, 'permission denied', 'العميل يستدعي cart_lines');
select pg_temp.expect_error($q$select * from admin_coupons()$q$, 'permission denied', 'العميل يستدعي admin_coupons');
select pg_temp.expect_error('select * from coupons', 'permission denied', 'العميل يقرأ الكوبونات');
select pg_temp.expect_error('select * from coupon_products', 'permission denied', 'العميل يقرأ منتجات الكوبون');
select pg_temp.expect_error($q$insert into order_items (order_id, product_id, product_name, quantity, unit_price_halalas, line_total_halalas)
  select id, '11111111-0000-0000-0000-000000000001', 'x', 1, 0, 0 from r where k = 'multi'$q$, 'permission denied', 'العميل يضيف عنصرًا لطلبه');
select pg_temp.expect_error($q$update order_items set unit_price_halalas = 0$q$, 'permission denied', 'العميل يعدّل سعر عنصر');
select pg_temp.expect_error($q$update orders set discount_halalas = 99999$q$, 'permission denied', 'العميل يعدّل الخصم');
select pg_temp.check((select count(*) > 0 from order_items), 'العميل يرى عناصر طلباته');
select pg_temp.check((select count(*) = 0 from order_items oi join orders o on o.id = oi.order_id where o.user_id <> auth.uid()), 'لا يرى عناصر غيره');
select pg_temp.as_user('cccccccc-0000-0000-0000-000000000003');
select pg_temp.check((select count(*) = 0 from order_items where order_id = (select id from r where k = 'multi')), 'C لا يرى عناصر طلب A');
reset role; set local role anon;
select pg_temp.expect_error('select * from order_items', 'permission denied', 'anon يقرأ عناصر الطلبات');
select pg_temp.expect_error('select * from cart_items', 'permission denied', 'anon يقرأ السلال');

-- ===== 6) السلة المحفوظة =====
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
insert into cart_items (product_id, quantity) values ('11111111-0000-0000-0000-000000000001', 2);
insert into cart_items (product_id, quantity) values ('11111111-0000-0000-0000-000000000001', 3) on conflict (user_id, product_id) do update set quantity = excluded.quantity;
select pg_temp.check((select quantity = 3 from cart_items), 'تحديث الكمية بـ upsert');
select pg_temp.expect_error($q$update cart_items set quantity = 6$q$, 'check', 'كمية 6');
select pg_temp.expect_error($q$insert into cart_items (product_id, quantity) values ('33333333-0000-0000-0000-000000000003', 1)$q$, 'row-level security', 'منتج موقوف');
select pg_temp.expect_error($q$insert into cart_items (user_id, product_id, quantity) values ('bbbbbbbb-0000-0000-0000-000000000002', '22222222-0000-0000-0000-000000000002', 1)$q$, 'permission denied', 'إضافة لسلة غيره');
select pg_temp.expect_error($q$update cart_items set product_id = '22222222-0000-0000-0000-000000000002'$q$, 'permission denied', 'تغيير منتج العنصر');
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.check((select count(*) = 0 from cart_items), 'B لا يرى سلة A');
delete from cart_items; update cart_items set quantity = 1;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.check((select quantity = 3 from cart_items), 'B لم يمس سلة A');
-- الحد 10 منتجات
reset role;
insert into products (slug, name, price_halalas, product_type) select 'bulk-' || g, 'b' || g, 100, 'code' from generate_series(1, 10) g;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
insert into cart_items (product_id, quantity) select id, 1 from storefront_products where slug like 'bulk-%' order by slug limit 9;
select pg_temp.expect_error($q$insert into cart_items (product_id, quantity) select id, 1 from storefront_products where slug = 'bulk-9'$q$, 'cart_full', 'المنتج الحادي عشر');

reset role;
select 'CART/COUPONS: ALL PASS' as result;
rollback;
