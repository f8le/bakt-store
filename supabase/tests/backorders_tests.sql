-- اختبارات البيع بلا مخزون (012). التشغيل بعد 001..012 → "BACKORDERS: ALL PASS"
begin;
create function pg_temp.expect_error(q text, pattern text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then if sqlerrm ~* pattern then return; end if; raise exception 'FAIL (خطأ غير متوقع "%"): %', sqlerrm, label; end;
  raise exception 'FAIL (لم يُرفض): %', label;
end $$;
create function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAIL: %', label; end if; end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;
insert into auth.users (id, email) values ('aaaaaaaa-0000-0000-0000-000000000001', 'a@t'), ('bbbbbbbb-0000-0000-0000-000000000002', 'b@t');
insert into products (id, slug, name, price_halalas, product_type, allow_backorder, backorder_eta) values
  ('11111111-0000-0000-0000-000000000001', 'bo', 'بالطلب', 1000, 'subscription', true, 'خلال ساعة'),
  ('22222222-0000-0000-0000-000000000002', 'normal', 'عادي', 1000, 'code', false, 'خلال 24 ساعة');
create temp table r (k text primary key, id uuid); grant all on r to authenticated;
create function pg_temp.pay(k text) returns text language sql as $$ select process_paid_payment(id, 'pay_' || k, total_halalas, 'SAR', 'evt_' || k, 'payment_paid') from orders where id = (select id from r where r.k = $1) $$;

-- ===== قابل للشراء بلا مخزون =====
set local role anon;
select pg_temp.check((select in_stock and not has_stock and allow_backorder and backorder_eta = 'خلال ساعة' from storefront_products where slug = 'bo'), 'بالطلب: قابل للشراء بلا مخزون');
select pg_temp.check((select not in_stock from storefront_products where slug = 'normal'), 'العادي بلا مخزون: غير متوفر');
reset role;
insert into r select 'a', id from create_order('aaaaaaaa-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 1, 'k1');
insert into r select 'b', id from create_order('bbbbbbbb-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 2, 'k2');
select pg_temp.expect_error($q$select create_order('aaaaaaaa-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000002', 1, 'k3')$q$, 'out_of_stock', 'العادي لا يُشترى');
-- إغلاق البيع يغلب
update products set sales_paused = true where slug = 'bo';
select pg_temp.expect_error($q$select create_order('aaaaaaaa-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 1, 'k4')$q$, 'out_of_stock', 'المغلق يدويًا لا يُشترى');
update products set sales_paused = false where slug = 'bo';

-- ===== الدفع: ينتظر بدل الفشل =====
select pg_temp.check(pg_temp.pay('a') = 'ok', 'دفع أ'); select pg_temp.check(pg_temp.pay('b') = 'ok', 'دفع ب');
select pg_temp.check((select bool_and(payment_status = 'paid' and fulfillment_status = 'pending') from orders where id in (select id from r)), 'الطلبان ينتظران');
select pg_temp.check((select orders = 2 and units = 3 from admin_waiting_orders() where product_id = '11111111-0000-0000-0000-000000000001'), 'عدد المنتظر');

-- ===== إضافة مخزون: تسليم بالأقدم أولًا، والتوقف عند من لا يكفيه =====
select add_inventory_items('11111111-0000-0000-0000-000000000001', array['C1', 'C2'], null, null);
select pg_temp.check((select fulfill_waiting_orders('11111111-0000-0000-0000-000000000001') = array[(select id from r where k = 'a')]), 'سُلّم الأقدم (أ) فقط');
select pg_temp.check((select fulfillment_status = 'pending' from orders where id = (select id from r where k = 'b')), 'ب (يحتاج 2) ينتظر، والمتبقي 1');
select pg_temp.check((select count(*) = 1 from inventory_items where status = 'available'), 'لا تسليم جزئي لـ ب');
select add_inventory_items('11111111-0000-0000-0000-000000000001', array['C3'], null, null);
select pg_temp.check((select fulfill_waiting_orders('11111111-0000-0000-0000-000000000001') = array[(select id from r where k = 'b')]), 'سُلّم ب بعد الإضافة');
select pg_temp.check((select count(*) = 2 from deliveries where order_id = (select id from r where k = 'b')), 'ب استلم 2');
select pg_temp.check((select fulfill_waiting_orders('11111111-0000-0000-0000-000000000001') = '{}'), 'لا شيء ينتظر');
-- ===== مع وجود مخزون: فوري =====
select add_inventory_items('11111111-0000-0000-0000-000000000001', array['C4'], null, null);
insert into r select 'c', id from create_order('aaaaaaaa-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 1, 'k5');
select pg_temp.check(pg_temp.pay('c') = 'ok', 'دفع ج');
select pg_temp.check((select fulfillment_status = 'fulfilled' from orders where id = (select id from r where k = 'c')), 'فوري عند توفر المخزون');
-- ===== العادي الذي فشل يُسلَّم أيضًا عند إضافة مخزون =====
update products set allow_backorder = true where slug = 'normal';
insert into r select 'd', id from create_order('aaaaaaaa-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000002', 1, 'k6');
update products set allow_backorder = false where slug = 'normal';
select pg_temp.check(pg_temp.pay('d') = 'ok', 'دفع د');
select pg_temp.check((select fulfillment_status = 'failed' from orders where id = (select id from r where k = 'd')), 'العادي بلا مخزون: فشل');
select add_inventory_items('22222222-0000-0000-0000-000000000002', array['N1'], null, null);
select pg_temp.check((select fulfill_waiting_orders('22222222-0000-0000-0000-000000000002') = array[(select id from r where k = 'd')]), 'الفاشل يُسلَّم بعد الإضافة');

-- ===== الصلاحيات =====
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true); set local role authenticated;
select pg_temp.expect_error($q$select fulfill_waiting_orders('11111111-0000-0000-0000-000000000001')$q$, 'permission denied', 'العميل يستدعي التسليم');
select pg_temp.expect_error($q$select * from admin_waiting_orders()$q$, 'permission denied', 'العميل يقرأ المنتظر');
select pg_temp.expect_error($q$update products set allow_backorder = true$q$, 'permission denied', 'العميل يغيّر الخاصية');
reset role;
select 'BACKORDERS: ALL PASS' as result;
rollback;
