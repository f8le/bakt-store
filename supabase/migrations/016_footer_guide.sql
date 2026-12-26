-- ============ آخر الصفحة (حسابات التواصل ووثيقة العمل الحر) وصفحة شرح التفعيل ============
-- يكتبها الأدمن من لوحة الإدارة، والفارغ لا يظهر في الموقع. آمن لإعادة التشغيل.
alter table store_settings add column if not exists socials jsonb;          -- { instagram, x, tiktok, snapchat, telegram } روابط https
alter table store_settings add column if not exists freelance_doc text;     -- رقم وثيقة العمل الحر
alter table store_settings add column if not exists guide jsonb;            -- { title, intro, steps: [{ title, body }], note, product_ids }
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'store_settings_socials_check') then
    alter table store_settings add constraint store_settings_socials_check check (jsonb_typeof(socials) = 'object' and char_length(socials::text) <= 2000);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'store_settings_freelance_doc_check') then
    alter table store_settings add constraint store_settings_freelance_doc_check check (freelance_doc ~ '^[A-Za-z0-9-]{4,30}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'store_settings_guide_check') then
    alter table store_settings add constraint store_settings_guide_check check (jsonb_typeof(guide) = 'object' and char_length(guide::text) <= 40000);
  end if;
end $$;
