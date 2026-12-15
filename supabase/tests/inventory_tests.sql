-- اختبارات المخزون (011). التشغيل بعد 001..011 → "INVENTORY: ALL PASS"
begin;
create function pg_temp.expect_error(q text, pattern text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then if sqlerrm ~* pattern then return; end if; raise exception 'FAIL (خطأ غير متوقع "%"): %', sqlerrm, label; end;
  raise exception 'FAIL (لم يُرفض): %', label;
end $$;
create function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAIL: %', label; end if; end $$;
grant execute on all functions in schema pg_temp to anon, authenticated;
insert into auth.users (id, email) values ('aaaaaaaa-0000-0000-0000-000000000001', 'admin@t'), ('bbbbbbbb-0000-0000-0000-000000000002', 'c@t');
insert into products (id, slug, name, price_halalas, product_type, low_stock_threshold) values ('11111111-0000-0000-0000-000000000001', 'p1', 'منتج', 1000, 'code', 2);

-- ===== الإضافة تتخطى المكرر =====
select pg_temp.check((select add_inventory_items('11111111-0000-0000-0000-000000000001', array['A','B','A','  ','C'], ' دفعة 1 ', 'aaaaaaaa-0000-0000-0000-000000000001') = 3), 'تُضاف الفريدة فقط');
select pg_temp.check((select add_inventory_items('11111111-0000-0000-0000-000000000001', array['B','C','D'], null, 'aaaaaaaa-0000-0000-0000-000000000001') = 1), 'الموجود مسبقًا يُتخطى');
select pg_temp.check((select count(*) = 4 and count(*) filter (where batch_note = 'دفعة 1') = 3 from inventory_items), 'الملاحظة محفوظة');
select pg_temp.expect_error($q$select add_inventory_items(gen_random_uuid(), array['X'], null, null)$q$, 'product_not_found', 'منتج غير موجود');
select pg_temp.expect_error($q$update inventory_items set batch_note = repeat('x', 81)$q$, 'check', 'ملاحظة طويلة');
select pg_temp.expect_error($q$update products set low_stock_threshold = -1$q$, 'check', 'حد سالب');

-- ===== إغلاق البيع يدويًا =====
select pg_temp.check((select in_stock and not sales_paused from storefront_products where slug = 'p1'), 'متوفر قبل الإغلاق');
update products set sales_paused = true where slug = 'p1';
set local role anon;
select pg_temp.check((select not in_stock and sales_paused from storefront_products where slug = 'p1'), 'مغلق: ظاهر لكن غير متوفر');
reset role;
select pg_temp.expect_error($q$select create_order('bbbbbbbb-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 1, 'k1')$q$, 'out_of_stock', 'لا يُشترى وهو مغلق');
select pg_temp.expect_error($q$select create_cart_order('bbbbbbbb-0000-0000-0000-000000000002', '[{"product_id":"11111111-0000-0000-0000-000000000001","qty":1}]', null, 'k2')$q$, 'out_of_stock', 'ولا من السلة');
select pg_temp.check((select count(*) = 0 from (select jsonb_array_elements(quote_cart(null, '[{"product_id":"11111111-0000-0000-0000-000000000001","qty":1}]')->'lines') l) x where (l->>'in_stock')::boolean), 'المعاينة تظهره غير متوفر');
update products set sales_paused = false where slug = 'p1';
select pg_temp.check((select total_halalas = 1000 from create_order('bbbbbbbb-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 1, 'k3')), 'يُشترى بعد الفتح');

-- ===== الملخص والتنبيه =====
select pg_temp.check((select available = 4 and sold = 0 and low_stock_threshold = 2 from admin_inventory_v2() where name = 'منتج'), 'الملخص');
select pg_temp.check((select jsonb_array_length(admin_stats()->'low_stock') = 0), 'فوق الحد: ليس منخفضًا');
update inventory_items set status = 'void' where secret in ('A', 'B');
select pg_temp.check((select jsonb_array_length(admin_stats()->'low_stock') = 1), 'عند الحد: منخفض');
update products set sales_paused = true where slug = 'p1';
select pg_temp.check((select jsonb_array_length(admin_stats()->'low_stock') = 0), 'المغلق يدويًا لا يُعد منخفضًا');

-- ===== الصلاحيات =====
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-000000000002', true); set local role authenticated;
select pg_temp.expect_error($q$select add_inventory_items('11111111-0000-0000-0000-000000000001', array['Z'], null, null)$q$, 'permission denied', 'العميل يضيف مخزونًا');
select pg_temp.expect_error($q$select * from admin_inventory_v2()$q$, 'permission denied', 'العميل يقرأ الملخص');
select pg_temp.expect_error($q$update products set sales_paused = false$q$, 'permission denied', 'العميل يفتح البيع');
reset role;
select 'INVENTORY: ALL PASS' as result;
rollback;
