-- اختبارات أمان التقييمات. التشغيل بعد 001..005 على قاعدة الاختبار (مع supabase_shim.sql):
--   psql -v ON_ERROR_STOP=1 -d t -f reviews_tests.sql   → "REVIEWS: ALL PASS" أو يتوقف عند أول فشل
begin;
insert into auth.users (id, email) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'buyer@t'), ('bbbbbbbb-0000-0000-0000-000000000002', 'nobuy@t'), ('cccccccc-0000-0000-0000-000000000003', 'pending@t');
update profiles set full_name = 'سارة العتيبي' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
insert into products (id, slug, name, price_halalas, product_type) values
  ('11111111-0000-0000-0000-000000000001', 'live', 'معروض', 100, 'code'),
  ('33333333-0000-0000-0000-000000000003', 'other', 'آخر', 100, 'code');
insert into orders (id, user_id, product_id, product_name, quantity, unit_price_halalas, subtotal_halalas, total_halalas, idempotency_key, payment_status) values
  ('0a000000-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'معروض', 1, 100, 100, 100, 'k1', 'paid'),
  ('0a000000-0000-0000-0000-000000000002', 'cccccccc-0000-0000-0000-000000000003', '11111111-0000-0000-0000-000000000001', 'معروض', 1, 100, 100, 100, 'k2', 'pending');
insert into order_items (order_id, product_id, product_name, quantity, unit_price_halalas, line_total_halalas) values
  ('0a000000-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 'معروض', 1, 100, 100),
  ('0a000000-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 'معروض', 1, 100, 100);

create function pg_temp.as_user(u text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u, true), set_config('role', 'authenticated', true) $$;
create function pg_temp.expect_error(q text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then return; end;
  raise exception 'FAIL (لم يُرفض): %', label;
end $$;
create function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin if not ok then raise exception 'FAIL: %', label; end if; end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

-- 1) المشتري يقيّم
select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
insert into product_reviews (product_id, rating, comment) values ('11111111-0000-0000-0000-000000000001', 5, 'ممتاز');
-- 2) تقييم ثانٍ لنفس المنتج مرفوض
select pg_temp.expect_error($q$insert into product_reviews (product_id, rating) values ('11111111-0000-0000-0000-000000000001', 1)$q$, 'تقييم مكرر');
-- 3) منتج لم يشتره مرفوض
select pg_temp.expect_error($q$insert into product_reviews (product_id, rating) values ('33333333-0000-0000-0000-000000000003', 5)$q$, 'منتج لم يشتره');
-- 4) قيم غير صالحة
select pg_temp.expect_error($q$update product_reviews set rating = 6$q$, 'نجوم 6');
select pg_temp.expect_error($q$update product_reviews set rating = 0$q$, 'نجوم 0');
select pg_temp.expect_error($q$update product_reviews set comment = repeat('x', 501)$q$, 'تعليق طويل');
select pg_temp.expect_error($q$update product_reviews set comment = ''$q$, 'تعليق فارغ');
-- 5) التعديل مسموح، لكن ليس تغيير المنتج أو المالك أو التاريخ
update product_reviews set rating = 4, comment = null;
select pg_temp.check((select rating from product_reviews) = 4, 'تعديل النجوم');
select pg_temp.expect_error($q$update product_reviews set product_id = '33333333-0000-0000-0000-000000000003'$q$, 'نقل لمنتج آخر');
select pg_temp.expect_error($q$update product_reviews set user_id = 'bbbbbbbb-0000-0000-0000-000000000002'$q$, 'تغيير المالك');
select pg_temp.expect_error($q$update product_reviews set created_at = now() - interval '1 year'$q$, 'تزوير التاريخ');
-- 5ب) المشتري لا ينشر تقييمًا باسم عميل آخر لم يقيّم بعد (لا يصطدم بقيد التكرار، فالرفض من الصلاحيات)
select pg_temp.expect_error($q$insert into product_reviews (user_id, product_id, rating) values ('bbbbbbbb-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 1)$q$, 'المشتري ينشر باسم غيره');
-- 6) العميل لا يحذف تقييمه (الحذف للأدمن فقط)
select pg_temp.expect_error($q$delete from product_reviews$q$, 'حذف العميل');

-- 7) غير المشتري وصاحب الطلب غير المدفوع لا يقيّمان، ولا يريان أو يعدّلان تقييم غيرهما
select pg_temp.as_user('bbbbbbbb-0000-0000-0000-000000000002');
select pg_temp.expect_error($q$insert into product_reviews (product_id, rating) values ('11111111-0000-0000-0000-000000000001', 1)$q$, 'غير مشترٍ');
select pg_temp.expect_error($q$insert into product_reviews (user_id, product_id, rating) values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 1)$q$, 'باسم غيره');
select pg_temp.check((select count(*) from product_reviews) = 0, 'لا يرى تقييم غيره في الجدول');
update product_reviews set rating = 1;
select pg_temp.as_user('cccccccc-0000-0000-0000-000000000003');
select pg_temp.expect_error($q$insert into product_reviews (product_id, rating) values ('11111111-0000-0000-0000-000000000001', 1)$q$, 'طلب غير مدفوع');

-- 8) العرض العام: الزائر يرى التقييم بالاسم الأول فقط وبلا user_id، ولا يصل للجدول
reset role; set local role anon;
select pg_temp.check((select rating from public_reviews) = 4, 'تعديل غيره لم يؤثر + الزائر يرى');
select pg_temp.check((select reviewer from public_reviews) = 'سارة', 'الاسم الأول فقط');
select pg_temp.check(not exists (select 1 from information_schema.columns where table_name = 'public_reviews' and column_name in ('user_id', 'email')), 'لا user_id في العرض العام');
select pg_temp.expect_error('select * from product_reviews', 'anon يقرأ الجدول');
select pg_temp.check((select rating_avg = 4 and rating_count = 1 from storefront_products where slug = 'live'), 'المتوسط في المتجر');

-- 9) إيقاف المنتج يخفي تقييماته من العرض العام
reset role;
update products set is_active = false where slug = 'live';
set local role anon;
select pg_temp.check((select count(*) from public_reviews) = 0, 'تقييمات منتج موقوف مخفية');

-- 10) حذف الحساب يحذف تقييماته (الطلبات تمنع حذف الحساب أصلًا، فنحذفها أولًا لأجل الاختبار)
reset role;
delete from order_items where order_id = '0a000000-0000-0000-0000-000000000001';
delete from orders where user_id = 'aaaaaaaa-0000-0000-0000-000000000001';
delete from auth.users where id = 'aaaaaaaa-0000-0000-0000-000000000001';
select pg_temp.check((select count(*) from product_reviews) = 0, 'cascade');

select 'REVIEWS: ALL PASS' as result;
rollback;
