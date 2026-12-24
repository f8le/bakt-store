-- بعد 001..015: psql -v ON_ERROR_STOP=1 -d t -f hide_orders_tests.sql → "HIDE ORDERS: ALL PASS". داخل معاملة تُلغى.
begin;
insert into auth.users (id, email) values ('aaaaaaaa-0000-0000-0000-000000000001', 'a@t'), ('bbbbbbbb-0000-0000-0000-000000000002', 'b@t');
insert into products (id, slug, name, price_halalas, product_type) values ('11111111-0000-0000-0000-000000000001', 'live', 'معروض', 100, 'code');
insert into orders (id, user_id, product_id, product_name, quantity, unit_price_halalas, subtotal_halalas, total_halalas, payment_status, idempotency_key)
select ('0000000' || n || '-0000-0000-0000-000000000000')::uuid, u::uuid, '11111111-0000-0000-0000-000000000001', 'p', 1, 100, 100, 100, s::payment_status, 'k' || n
from (values (1,'aaaaaaaa-0000-0000-0000-000000000001','pending'), (2,'aaaaaaaa-0000-0000-0000-000000000001','failed'), (3,'aaaaaaaa-0000-0000-0000-000000000001','paid'),
             (4,'aaaaaaaa-0000-0000-0000-000000000001','refunded'), (5,'bbbbbbbb-0000-0000-0000-000000000002','pending')) v(n,u,s);
create function pg_temp.as_user(u text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u, true), set_config('role', 'authenticated', true) $$;
create function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin if ok is not true then raise exception 'FAIL: %', label; end if; end $$;
create function pg_temp.expect_error(q text, label text) returns void language plpgsql as $$
begin begin execute q; exception when others then return; end; raise exception 'FAIL (لم يُرفض): %', label; end $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

select pg_temp.as_user('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.check(hide_my_orders('00000003-0000-0000-0000-000000000000') = 0, 'المدفوع لا يُحذف');
select pg_temp.check(hide_my_orders('00000004-0000-0000-0000-000000000000') = 0, 'المسترد لا يُحذف');
select pg_temp.check(hide_my_orders('00000005-0000-0000-0000-000000000000') = 0, 'طلب غيره لا يُحذف');
select pg_temp.check(hide_my_orders('00000001-0000-0000-0000-000000000000') = 1, 'حذف طلب واحد');
select pg_temp.check((select hidden_by_customer_at is null from orders where id = '00000002-0000-0000-0000-000000000000'), 'الباقي لم يُمس');
select pg_temp.check(hide_my_orders() = 1, 'الكل = المتبقي غير المدفوع');
select pg_temp.expect_error($q$update orders set hidden_by_customer_at = now()$q$, 'تعديل مباشر');
select pg_temp.expect_error($q$delete from orders$q$, 'حذف مباشر');
reset role;
select pg_temp.check((select count(*) from orders) = 5, 'لا صف حُذف من القاعدة');
select pg_temp.check((select array_agg(left(id::text, 8) order by id) from orders where hidden_by_customer_at is not null) = array['00000001','00000002'], 'المخفي هو 1 و2 فقط');
select set_config('request.jwt.claim.sub', '', true), set_config('role', 'anon', true);
select pg_temp.expect_error($q$select hide_my_orders()$q$, 'زائر');
select 'HIDE ORDERS: ALL PASS' as result;
rollback;
