-- اختبارات أدوات الإدارة (008). التشغيل بعد 001..008: psql -v ON_ERROR_STOP=1 -d t -f admin_tools_tests.sql → "ADMIN TOOLS: ALL PASS"
begin;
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
create function pg_temp.as_user(u text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u, true), set_config('role', 'authenticated', true) $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

insert into auth.users (id, email) values ('aaaaaaaa-0000-0000-0000-000000000001', 'admin@t'), ('bbbbbbbb-0000-0000-0000-000000000002', 'cust@t');
update profiles set role = 'admin' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
insert into products (id, slug, name, price_halalas, product_type) values ('11111111-0000-0000-0000-000000000001', 'p1', 'منتج', 1000, 'code');
insert into inventory_items (product_id, secret) select '11111111-0000-0000-0000-000000000001', 'S' || g from generate_series(1, 5) g;

-- ===== الحظر =====
-- قبل الحظر: يشتري
select pg_temp.check((select total_halalas = 1000 from create_order('bbbbbbbb-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 1, 'b1')), 'يشتري قبل الحظر');
update orders set payment_status = 'paid' where idempotency_key = 'b1';
-- العميل لا يحظر نفسه ولا يرفع الحظر
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.expect_error($q$update profiles set is_banned = false$q$, 'permission denied', 'العميل يعدّل is_banned');
reset role;
update profiles set is_banned = true, banned_at = now() where id = 'bbbbbbbb-0000-0000-0000-000000000002';
select pg_temp.expect_error($q$select create_order('bbbbbbbb-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 1, 'b2')$q$, 'account_banned', 'المحظور يشتري');
select pg_temp.expect_error($q$select create_cart_order('bbbbbbbb-0000-0000-0000-000000000002', '[{"product_id":"11111111-0000-0000-0000-000000000001","qty":1}]', null, 'b3')$q$, 'account_banned', 'المحظور يشتري من السلة');
-- نفس مفتاح طلب سابق يعيده (لا ينشئ جديدًا) حتى للمحظور
select pg_temp.check((select idempotency_key = 'b1' from create_order('bbbbbbbb-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 1, 'b1')), 'الطلب القديم يبقى');
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.expect_error($q$insert into product_reviews (product_id, rating) values ('11111111-0000-0000-0000-000000000001', 5)$q$, 'account_banned', 'المحظور يقيّم');
select pg_temp.check((select count(*) = 1 from orders), 'المحظور يرى طلباته');
reset role;
update profiles set is_banned = false where id = 'bbbbbbbb-0000-0000-0000-000000000002';
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002');
insert into product_reviews (product_id, rating) values ('11111111-0000-0000-0000-000000000001', 5);
reset role;

-- ===== المشرفون =====
select set_user_role('bbbbbbbb-0000-0000-0000-000000000002', 'admin');
select pg_temp.check((select count(*) = 2 from profiles where role = 'admin'), 'ترقية');
select set_user_role('aaaaaaaa-0000-0000-0000-000000000001', 'customer');
select pg_temp.expect_error($q$select set_user_role('bbbbbbbb-0000-0000-0000-000000000002', 'customer')$q$, 'last_admin', 'إزالة آخر مشرف');
select pg_temp.expect_error($q$select set_user_role(gen_random_uuid(), 'admin')$q$, 'user_not_found', 'مستخدم غير موجود');
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.expect_error($q$select set_user_role('aaaaaaaa-0000-0000-0000-000000000001', 'admin')$q$, 'permission denied', 'العميل يستدعي set_user_role');
select pg_temp.expect_error($q$select * from admin_customer('aaaaaaaa-0000-0000-0000-000000000001')$q$, 'permission denied', 'admin_customer');
select pg_temp.expect_error($q$select * from admin_sales_daily(30)$q$, 'permission denied', 'admin_sales_daily');
select pg_temp.expect_error($q$select * from admin_customers_v2()$q$, 'permission denied', 'admin_customers_v2');
reset role;

-- ===== التقارير وتفاصيل العميل =====
select pg_temp.check((select count(*) = 14 and sum(revenue) = 1000 and sum(orders) = 1 from admin_sales_daily(7)), 'المبيعات اليومية: 14 يومًا (الحالية + السابقة)');
select pg_temp.check((select orders_paid = 1 and total_spent = 1000 and reviews = 1 and email = 'cust@t' from admin_customer('bbbbbbbb-0000-0000-0000-000000000002')), 'تفاصيل العميل');
select pg_temp.check((select count(*) = 2 from admin_customers_v2()), 'قائمة العملاء');

-- ===== الإعدادات =====
set local role anon;
select pg_temp.check((select count(*) = 1 from store_settings), 'الإعدادات مقروءة للعامة');
select pg_temp.expect_error($q$update store_settings set whatsapp = '966500000000'$q$, 'permission denied', 'الزائر يعدّل الإعدادات');
reset role;
select pg_temp.expect_error($q$update store_settings set whatsapp = '+966500000000'$q$, 'check', 'واتساب بعلامة +');
select pg_temp.expect_error($q$update store_settings set support_email = 'not-an-email'$q$, 'check', 'بريد غير صالح');
select pg_temp.expect_error($q$insert into store_settings (id) values (2)$q$, 'check|duplicate', 'صف ثانٍ');
select pg_temp.expect_error($q$update store_settings set footer_description = repeat('x', 501)$q$, 'check', 'وصف أطول من 500');
update store_settings set footer_description = repeat('x', 500);
update store_settings set whatsapp = '966557580122', support_email = 'baktstore@gmail.com';

select 'ADMIN TOOLS: ALL PASS' as result;
rollback;
