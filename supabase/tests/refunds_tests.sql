-- اختبارات الاسترداد وإعادة التسليم (010). التشغيل بعد 001..010 → "REFUNDS: ALL PASS"
begin;
create function pg_temp.expect_error(q text, pattern text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then if sqlerrm ~* pattern then return; end if; raise exception 'FAIL (خطأ غير متوقع "%"): %', sqlerrm, label; end;
  raise exception 'FAIL (لم يُرفض): %', label;
end $$;
create function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAIL: %', label; end if; end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;
insert into auth.users (id, email) values ('aaaaaaaa-0000-0000-0000-000000000001', 'admin@t'), ('bbbbbbbb-0000-0000-0000-000000000002', 'cust@t');
insert into products (id, slug, name, price_halalas, product_type) values ('11111111-0000-0000-0000-000000000001', 'p1', 'منتج', 1000, 'code');
insert into inventory_items (product_id, secret) values ('11111111-0000-0000-0000-000000000001', 'CODE-1');
create temp table r (k text primary key, id uuid); grant all on r to authenticated;
-- طلبان على عنصر واحد: الأول يُسلَّم، والثاني يفشل تسليمه
insert into r select 'a', id from create_order('bbbbbbbb-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 1, 'k1');
insert into r select 'b', id from create_order('bbbbbbbb-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 1, 'k2');
select pg_temp.check((select process_paid_payment(id, 'pay_a', 1000, 'SAR', 'e1', 'payment_paid') = 'ok' from r where k = 'a'), 'دفع أ');
select pg_temp.check((select process_paid_payment(id, 'pay_b', 1000, 'SAR', 'e2', 'payment_paid') = 'ok' from r where k = 'b'), 'دفع ب');
select pg_temp.check((select fulfillment_status = 'failed' from orders where id = (select id from r where k = 'b')), 'ب فشل تسليمه');

-- ===== إعادة التسليم بعد إضافة مخزون =====
select fulfill_order(id) from r where k = 'b';
select pg_temp.check((select fulfillment_status = 'failed' from orders where id = (select id from r where k = 'b')), 'بلا مخزون يبقى فاشلًا');
insert into inventory_items (product_id, secret) values ('11111111-0000-0000-0000-000000000001', 'CODE-2');
select fulfill_order(id) from r where k = 'b';
select pg_temp.check((select fulfillment_status = 'fulfilled' from orders where id = (select id from r where k = 'b')), 'نجح بعد إضافة المخزون');
select pg_temp.check((select count(*) = 1 from deliveries where order_id = (select id from r where k = 'b')), 'تسليم واحد فقط');
select fulfill_order(id) from r where k = 'b';
select pg_temp.check((select count(*) = 1 from deliveries where order_id = (select id from r where k = 'b')), 'التكرار لا يسلّم مرتين');

-- ===== الاسترداد =====
select pg_temp.expect_error($q$select mark_order_refunded((select id from r where k='a'), 'aaaaaaaa-0000-0000-0000-000000000001', 'pay_WRONG', 1000)$q$, 'payment_mismatch', 'رقم دفعة خاطئ');
select pg_temp.expect_error($q$select mark_order_refunded((select id from r where k='a'), 'aaaaaaaa-0000-0000-0000-000000000001', 'pay_a', 500)$q$, 'amount_mismatch', 'مبلغ جزئي');
select pg_temp.check((select mark_order_refunded(id, 'aaaaaaaa-0000-0000-0000-000000000001', 'pay_a', 1000) = 'ok' from r where k = 'a'), 'استرداد');
select pg_temp.check((select payment_status = 'refunded' and refunded_at is not null and refunded_by = 'aaaaaaaa-0000-0000-0000-000000000001' from orders where id = (select id from r where k = 'a')), 'حالة الطلب');
select pg_temp.check((select status = 'refunded' from payments where provider_payment_id = 'pay_a'), 'حالة الدفعة');
select pg_temp.check((select mark_order_refunded(id, 'aaaaaaaa-0000-0000-0000-000000000001', 'pay_a', 1000) = 'already_refunded' from r where k = 'a'), 'التكرار آمن');
select pg_temp.check((select count(*) = 1 from audit_logs where action = 'payment.refunded'), 'Audit مرة واحدة');
insert into inventory_items (product_id, secret) values ('11111111-0000-0000-0000-000000000001', 'CODE-3');
insert into r select 'c', id from create_order('bbbbbbbb-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 1, 'k3');
select pg_temp.expect_error($q$select mark_order_refunded((select id from r where k='c'), 'aaaaaaaa-0000-0000-0000-000000000001', 'x', 1000)$q$, 'not_paid', 'طلب غير مدفوع');
-- العميل لا يرى أكواد الطلب المسترد
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000002', true); set local role authenticated;
select pg_temp.check((select count(*) = 1 and bool_and(order_id = (select id from r where k = 'b')) from my_deliveries()), 'أكواد المسترد مخفية');
select pg_temp.expect_error($q$select mark_order_refunded((select id from r where k='b'), 'bbbbbbbb-0000-0000-0000-000000000002', 'pay_b', 1000)$q$, 'permission denied', 'العميل يستدعي الاسترداد');
reset role;
select 'REFUNDS: ALL PASS' as result;
rollback;
