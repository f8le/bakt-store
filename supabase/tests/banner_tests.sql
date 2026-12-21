-- اختبارات شرائح البانر. التشغيل بعد 001..013: psql -v ON_ERROR_STOP=1 -d t -f banner_tests.sql → "BANNER: ALL PASS"
begin;
create function pg_temp.expect_error(q text, label text) returns void language plpgsql as $$
begin begin execute q; exception when others then return; end; raise exception 'FAIL (لم يُرفض): %', label; end $$;
create function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAIL: %', label; end if; end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;

insert into banner_slides (title, button_link, image_url, sort_order) values ('عرض', '/products', 'https://cdn.example.com/a.webp', 1);
insert into banner_slides (title, button_link, sort_order) values ('رابط خارجي', 'https://example.com/x', 2);
insert into banner_slides (title, is_active) values ('مخفية', false);
-- روابط الأزرار والصور الخطرة مرفوضة
select pg_temp.expect_error($q$insert into banner_slides (title, button_link) values ('x', 'javascript:alert(1)')$q$, 'javascript في الزر');
select pg_temp.expect_error($q$insert into banner_slides (title, button_link) values ('x', '//evil.com')$q$, 'رابط // مخادع');
select pg_temp.expect_error($q$insert into banner_slides (title, button_link) values ('x', 'http://evil.com')$q$, 'http');
select pg_temp.expect_error($q$insert into banner_slides (title, button_link) values ('x', '/a b')$q$, 'مسافة');
select pg_temp.expect_error($q$insert into banner_slides (title, image_url) values ('x', 'data:image/png;base64,xx')$q$, 'صورة data:');
select pg_temp.expect_error($q$insert into banner_slides (title) values ('')$q$, 'عنوان فارغ');
-- الزائر يرى المفعّلة فقط ولا يكتب
set local role anon;
select pg_temp.check((select string_agg(title, ',' order by sort_order) from banner_slides) = 'عرض,رابط خارجي', 'المفعّلة فقط');
select pg_temp.expect_error($q$insert into banner_slides (title) values ('اختراق')$q$, 'anon يضيف');
select pg_temp.expect_error($q$update banner_slides set title = 'x'$q$, 'anon يعدّل');
select pg_temp.expect_error($q$delete from banner_slides$q$, 'anon يحذف');
reset role;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-000000000001', true); set local role authenticated;
select pg_temp.expect_error($q$update banner_slides set title = 'x'$q$, 'العميل يعدّل');
select pg_temp.check((select count(*) from banner_slides) = 2, 'العميل يرى المفعّلة فقط');
reset role;
-- 013: موضع البانر ومحاذاته
insert into categories (id, slug, name) values ('c1000000-0000-0000-0000-000000000001', 'subs', 'اشتراكات');
insert into banner_slides (title, placement, after_category_id, text_align, show_text) values ('بين الأقسام', 'section', 'c1000000-0000-0000-0000-000000000001', 'start', false);
select pg_temp.expect_error($q$insert into banner_slides (title, placement) values ('x', 'footer')$q$, 'موضع غير معروف');
select pg_temp.expect_error($q$insert into banner_slides (title, text_align) values ('x', 'left')$q$, 'محاذاة غير معروفة');
select pg_temp.check((select placement = 'hero' and text_align = 'center' and show_text from banner_slides where title = 'عرض'), 'القيم الافتراضية');
delete from categories where id = 'c1000000-0000-0000-0000-000000000001';
select pg_temp.check((select after_category_id is null from banner_slides where title = 'بين الأقسام'), 'حذف القسم لا يحذف البانر');
select 'BANNER: ALL PASS' as result;
rollback;
