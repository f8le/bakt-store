-- اختبارات 016: حقول آخر الصفحة وشرح التفعيل
\set ON_ERROR_STOP on
begin;
create function pg_temp.fails(q text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'ok: %', label; return; end;
  raise exception 'FAIL: %', label;
end $$;
update store_settings set socials = '{"x":"https://x.com/bakt"}', freelance_doc = 'FL-123456789', guide = '{"title":"t","steps":[]}';
update store_settings set socials = null, freelance_doc = null, guide = null;
select pg_temp.fails($q$update store_settings set socials = '[]'$q$, 'socials ليست كائنًا');
select pg_temp.fails($q$update store_settings set freelance_doc = '<b>'$q$, 'رقم وثيقة غير صالح');
select pg_temp.fails($q$update store_settings set guide = '"x"'$q$, 'guide ليس كائنًا');
select pg_temp.fails($q$update store_settings set guide = jsonb_build_object('t', repeat('x', 40001))$q$, 'guide أطول من الحد');
set local role anon;
select socials, freelance_doc, guide from store_settings;
select pg_temp.fails($q$update store_settings set guide = '{}'$q$, 'الزائر يعدّل الشرح');
reset role;
rollback;
\echo 'FOOTER GUIDE: ALL PASS'
