-- اختبارات أمان المفضلة. التشغيل: بعد 001 و002 و003 على قاعدة الاختبار (مع supabase_shim.sql)
--   psql -v ON_ERROR_STOP=1 -d t -f wishlist_tests.sql   → يطبع "WISHLIST: ALL PASS" أو يتوقف عند أول فشل
-- كل شيء داخل معاملة تُلغى في النهاية.
begin;
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'a@t'), ('bbbbbbbb-0000-0000-0000-000000000002', 'b@t');
insert into products (id, slug, name, price_halalas, product_type) values
  ('11111111-0000-0000-0000-000000000001', 'live', 'معروض', 100, 'code');
insert into products (id, slug, name, price_halalas, product_type, is_active) values
  ('22222222-0000-0000-0000-000000000002', 'off', 'موقوف', 100, 'code', false);
insert into products (id, slug, name, price_halalas, product_type)
  select gen_random_uuid(), 'bulk-' || g, 'p' || g, 100, 'code' from generate_series(1, 101) g;

create function pg_temp.as_user(u text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u, true), set_config('role', 'authenticated', true) $$;
create function pg_temp.expect_error(q text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then return; end;
  raise exception 'FAIL (لم يُرفض): %', label;
end $$;
create function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin if not ok then raise exception 'FAIL: %', label; end if; end $$;
grant execute on all functions in schema pg_temp to authenticated;

-- 1) المستخدم A يضيف منتجًا معروضًا
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
insert into wishlist_items (product_id) values ('11111111-0000-0000-0000-000000000001');
-- 2) إعادة الإضافة مع ON CONFLICT DO NOTHING لا تفشل (كما يرسلها PostgREST)
insert into wishlist_items (product_id) values ('11111111-0000-0000-0000-000000000001') on conflict (user_id, product_id) do nothing;
select pg_temp.check((select count(*) from wishlist_items) = 1, 'A يرى عنصرًا واحدًا');
-- 3) لا يضيف لغيره (user_id غير قابل للكتابة)
select pg_temp.expect_error($q$insert into wishlist_items (user_id, product_id) values ('bbbbbbbb-0000-0000-0000-000000000002','11111111-0000-0000-0000-000000000001')$q$, 'إضافة باسم مستخدم آخر');
-- 4) منتج موقوف أو غير موجود مرفوض
select pg_temp.expect_error($q$insert into wishlist_items (product_id) values ('22222222-0000-0000-0000-000000000002')$q$, 'منتج موقوف');
select pg_temp.expect_error($q$insert into wishlist_items (product_id) values (gen_random_uuid())$q$, 'منتج غير موجود');
-- 5) لا UPDATE
select pg_temp.expect_error($q$update wishlist_items set product_id = product_id$q$, 'تعديل');

-- 6) B لا يرى ولا يحذف مفضلة A
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.check((select count(*) from wishlist_items) = 0, 'B لا يرى مفضلة A');
delete from wishlist_items;
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.check((select count(*) from wishlist_items) = 1, 'حذف B لم يمس مفضلة A');

-- 7) الزائر (anon) ممنوع كليًا
reset role; set local role anon;
select pg_temp.expect_error('select * from wishlist_items', 'anon يقرأ');
select pg_temp.expect_error($q$insert into wishlist_items (product_id) values ('11111111-0000-0000-0000-000000000001')$q$, 'anon يضيف');

-- 8) الحد 100 عنصر، وإعادة إضافة موجود عند الامتلاء لا تفشل
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002');
insert into wishlist_items (product_id) select id from storefront_products where name like 'p%' order by name limit 100;
select pg_temp.expect_error($q$insert into wishlist_items (product_id) values ('11111111-0000-0000-0000-000000000001')$q$, 'العنصر 101');
insert into wishlist_items (product_id) select id from storefront_products where name like 'p%' order by name limit 1 on conflict (user_id, product_id) do nothing;

-- 9) حذف المستخدم A يحذف مفضلته
reset role;
delete from auth.users where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select pg_temp.check((select count(*) from wishlist_items where user_id = 'aaaaaaaa-0000-0000-0000-000000000001') = 0, 'cascade');

select 'WISHLIST: ALL PASS' as result;
rollback;
