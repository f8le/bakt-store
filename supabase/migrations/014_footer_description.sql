-- ============ وصف المتجر مع الشعار أسفل الموقع ============
-- نص متعدد الأسطر يكتبه الأدمن من الإعدادات. الفارغ = الشعار النصي. آمن لإعادة التشغيل.
alter table store_settings add column if not exists footer_description text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'store_settings_footer_description_check') then
    alter table store_settings add constraint store_settings_footer_description_check check (char_length(footer_description) <= 500);
  end if;
end $$;
