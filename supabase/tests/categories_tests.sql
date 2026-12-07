-- اختبارات الأقسام (009). التشغيل بعد 001..009 → "CATEGORIES: ALL PASS"
begin;
create function pg_temp.expect_error(q text, label text) returns void language plpgsql as $$
begin begin execute q; exception when others then return; end; raise exception 'FAIL (لم يُرفض): %', label; end $$;
create function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAIL: %', label; end if; end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;
insert into categories (id, slug, name, image_url, sort_order) values ('c1000000-0000-0000-0000-000000000001', 'subs', 'اشتراكات', 'https://cdn.example.com/a.webp', 1);
insert into categories (id, slug, name, is_active) values ('c2000000-0000-0000-0000-000000000002', 'hidden', 'مخفي', false);
insert into products (slug, name, price_halalas, product_type, category_id) values ('a', 'a', 100, 'code', 'c1000000-0000-0000-0000-000000000001');
insert into products (slug, name, price_halalas, product_type, category_id, is_active) values ('b', 'b', 100, 'code', 'c1000000-0000-0000-0000-000000000001', false);
select pg_temp.expect_error($q$update categories set image_url = 'javascript:alert(1)'$q$, 'صورة javascript');
select pg_temp.expect_error($q$update categories set image_url = 'http://x.com/a.png'$q$, 'صورة http');
select pg_temp.expect_error($q$update categories set name = ''$q$, 'اسم فارغ');
select pg_temp.check((select products = 2 and active_products = 1 from admin_categories() where slug = 'subs'), 'عدد المنتجات');
set local role anon;
select pg_temp.check((select string_agg(slug, ',') from categories) = 'subs', 'الزائر يرى الظاهرة فقط');
select pg_temp.check((select image_url is not null from categories where slug = 'subs'), 'الزائر يقرأ صورة القسم');
select pg_temp.expect_error($q$select * from admin_categories()$q$, 'الزائر يستدعي admin_categories');
select pg_temp.expect_error($q$update categories set name = 'x'$q$, 'الزائر يعدّل');
reset role;
select 'CATEGORIES: ALL PASS' as result;
rollback;
