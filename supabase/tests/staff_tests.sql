-- اختبارات 017: الموظفون (الصلاحيات، الوقت، الإحالات، الصور)
\set ON_ERROR_STOP on
begin;
create function pg_temp.fails(q text, label text, want text default null) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if want is not null and position(want in sqlerrm) = 0 then raise exception 'FAIL: % (خطأ غير متوقع: %)', label, sqlerrm; end if;
    raise notice 'ok: %', label; return; end;
  raise exception 'FAIL: %', label;
end $$;
create function pg_temp.ok(c boolean, label text) returns void language plpgsql as $$
begin if c is not true then raise exception 'FAIL: %', label; end if; raise notice 'ok: %', label; end $$;
insert into auth.users (id, email, raw_user_meta_data) values
 ('10000000-0000-0000-0000-000000000001','owner@t.co','{"full_name":"Owner"}'), ('10000000-0000-0000-0000-000000000002','Sara@t.co','{"full_name":"Sara A"}'),
 ('10000000-0000-0000-0000-000000000003','ali@t.co','{"full_name":"Ali"}'), ('10000000-0000-0000-0000-000000000004','buyer@t.co','{"full_name":"Buyer"}'),
 ('10000000-0000-0000-0000-000000000005','ban@t.co','{}');
update profiles set role='admin' where id='10000000-0000-0000-0000-000000000001';
update profiles set is_banned=true where id='10000000-0000-0000-0000-000000000005';
-- الإضافة
select pg_temp.ok(staff_add(' sara@T.co ', array['orders'], '10000000-0000-0000-0000-000000000001') = '10000000-0000-0000-0000-000000000002', 'إضافة بالبريد بأي حالة أحرف');
select staff_add('ali@t.co', '{}', '10000000-0000-0000-0000-000000000001');
select pg_temp.fails($q$select staff_add('no@t.co','{}',null)$q$, 'بريد غير مسجل', 'user_not_found');
select pg_temp.fails($q$select staff_add('owner@t.co','{}',null)$q$, 'المالك', 'is_admin');
select pg_temp.fails($q$select staff_add('ban@t.co','{}',null)$q$, 'محظور', 'is_banned');
select pg_temp.fails($q$select staff_add('ali@t.co','{}',null)$q$, 'مكرر', 'already_staff');
select pg_temp.fails($q$update staff set permissions = array['settings']$q$, 'صلاحية غير معروفة');
select pg_temp.ok((select role='customer' from profiles where id='10000000-0000-0000-0000-000000000002'), 'الموظف ليس أدمن');
update staff set ref_code='sara' where user_id='10000000-0000-0000-0000-000000000002';
update staff set ref_code='ali' where user_id='10000000-0000-0000-0000-000000000003';
-- الوقت
select staff_ping('10000000-0000-0000-0000-000000000002');
select pg_temp.ok(not exists (select 1 from staff_days), 'أول نبضة لا تُحسب');
update staff set last_seen_at = clock_timestamp() - interval '60 seconds' where ref_code='sara';
select staff_ping('10000000-0000-0000-0000-000000000002'); select staff_ping('10000000-0000-0000-0000-000000000002');
select pg_temp.ok((select seconds between 60 and 61 from staff_days), 'دقيقة تُحسب مرة واحدة ولو من نافذتين');
update staff set last_seen_at = clock_timestamp() - interval '10 minutes' where ref_code='sara';
select staff_ping('10000000-0000-0000-0000-000000000002');
select pg_temp.ok((select seconds between 60 and 61 from staff_days), 'الانقطاع الطويل لا يُحسب');
select pg_temp.ok(not staff_ping('10000000-0000-0000-0000-000000000004'), 'العميل ليس له وقت');
-- الإحالات
insert into products (id, slug, name, price_halalas, product_type) values ('20000000-0000-0000-0000-000000000001','t-staff','T',5000,'code');
insert into inventory_items (product_id, secret) select '20000000-0000-0000-0000-000000000001', 's'||g from generate_series(1,20) g;
insert into coupons (id, code, amount_halalas) values ('30000000-0000-0000-0000-000000000001','ALI10',1000);
update staff set coupon_id='30000000-0000-0000-0000-000000000001' where ref_code='ali';
create temp table t as select k, (create_cart_order(u::uuid, '[{"product_id":"20000000-0000-0000-0000-000000000001","qty":1}]', c, k)).id as id
 from (values ('a','10000000-0000-0000-0000-000000000004',null),('b','10000000-0000-0000-0000-000000000004','ALI10'),
  ('c','10000000-0000-0000-0000-000000000002',null),('d','10000000-0000-0000-0000-000000000004',null),('e','10000000-0000-0000-0000-000000000003','ALI10')) v(k,u,c);
select pg_temp.ok(attribute_order((select id from t where k='a'),'SARA')='link', 'رابط');
select pg_temp.ok(attribute_order((select id from t where k='b'),'sara')='coupon', 'الكوبون يغلب الرابط');
select pg_temp.ok(attribute_order((select id from t where k='c'),'sara') is null, 'شراء الموظف لنفسه لا يُحسب');
select pg_temp.ok(attribute_order((select id from t where k='e'),null) is null, 'كوبونه لنفسه لا يُحسب');
select pg_temp.ok(attribute_order((select id from t where k='d'),'nope') is null, 'رابط مجهول');
select attribute_order((select id from t where k='a'),'ali');
select pg_temp.ok((select staff_id='10000000-0000-0000-0000-000000000002' from order_referrals where order_id=(select id from t where k='a')), 'لا تتغيّر بعد تسجيلها');
select pg_temp.ok((select orders=0 and revenue=0 from admin_staff(30) where ref_code='sara'), 'غير المدفوع لا يُحسب');
update orders set payment_status='paid' where id in (select id from t where k in ('a','b'));
select pg_temp.ok(attribute_order((select id from t where k='a'),'ali') is null, 'المدفوع لا يُنسب لاحقًا');
insert into audit_logs (actor_id, action) values ('10000000-0000-0000-0000-000000000002','product.update'),('10000000-0000-0000-0000-000000000002','admin.access');
select pg_temp.ok((select orders=1 and customers=1 and revenue=5000 and actions=1 and seconds_today between 60 and 61 and seconds=seconds_today and email='Sara@t.co' from admin_staff(7,'10000000-0000-0000-0000-000000000002')), 'تقرير سارة');
select pg_temp.ok((select orders=1 and revenue=4000 and actions=0 and coupon_code='ALI10' from admin_staff(1) where ref_code='ali'), 'تقرير علي');
update orders set payment_status='refunded' where id=(select id from t where k='b');
select pg_temp.ok((select orders=0 from admin_staff(30) where ref_code='ali'), 'المسترد لا يُحسب');
-- الإيقاف والعودة
update staff set is_active=false where ref_code='sara';
select pg_temp.ok(not staff_ping('10000000-0000-0000-0000-000000000002'), 'الموقوف بلا نبض');
select pg_temp.ok(attribute_order((select id from t where k='d'),'sara') is null, 'الموقوف لا يُنسب له');
select pg_temp.ok((select not is_staff from admin_customers_v3('sara')), 'الموقوف ليس موظفًا في القائمة');
select staff_add('sara@t.co', array['reviews'], null);
select pg_temp.ok((select ref_code='sara' and permissions=array['reviews'] and is_active from staff where user_id='10000000-0000-0000-0000-000000000002'), 'العودة تبقي الرابط');
select pg_temp.ok((select is_staff from admin_customers_v3('sara')), 'علامة الموظف');
-- الصورة والصلاحيات المباشرة
select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',true);
set local role authenticated;
update profiles set avatar='cat-3' where id='10000000-0000-0000-0000-000000000002';
select pg_temp.fails($q$update profiles set avatar='https://x.co/a.png' where id='10000000-0000-0000-0000-000000000002'$q$, 'صورة من خارج المجموعة');
update profiles set avatar='cat-4' where id='10000000-0000-0000-0000-000000000004';
select pg_temp.fails('select * from staff', 'الموظف يقرأ جدول الموظفين');
select pg_temp.fails($q$update staff set permissions=array['orders','products']$q$, 'الموظف يرفع صلاحيته');
select pg_temp.fails($q$insert into staff_days values ('10000000-0000-0000-0000-000000000002','2026-01-01',500)$q$, 'الموظف يزيد وقته');
select pg_temp.fails('select * from order_referrals', 'الموظف يقرأ الإحالات');
select pg_temp.fails($q$select staff_ping('10000000-0000-0000-0000-000000000002')$q$, 'نبضة مباشرة');
select pg_temp.fails($q$select staff_add('buyer@t.co','{}',null)$q$, 'الموظف يضيف موظفًا');
select pg_temp.fails('select * from admin_staff()', 'الموظف يقرأ التقرير');
select pg_temp.fails('select * from admin_customers_v3()', 'الموظف يقرأ العملاء مباشرة');
select pg_temp.fails($q$select attribute_order('10000000-0000-0000-0000-000000000002','sara')$q$, 'نسبة مباشرة');
select pg_temp.ok(not is_admin(), 'is_admin للموظف = لا');
reset role;
select pg_temp.ok((select avatar='cat-3' from profiles where id='10000000-0000-0000-0000-000000000002'), 'غيّر صورته');
select pg_temp.ok((select avatar is null from profiles where id='10000000-0000-0000-0000-000000000004'), 'لم يغيّر صورة غيره');
insert into product_reviews (user_id, product_id, rating) values ('10000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001',5);
set local role anon;
select pg_temp.ok((select avatar='cat-3' and reviewer='Sara' from public_reviews where product_id='20000000-0000-0000-0000-000000000001'), 'الصورة مع التقييم للزائر');
select pg_temp.fails('select * from staff', 'الزائر يقرأ الموظفين');
reset role;
rollback;
\echo 'STAFF: ALL PASS'
