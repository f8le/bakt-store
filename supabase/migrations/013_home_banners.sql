-- ============ بانرات الرئيسية: العلوي + بانرات بين الأقسام ============
-- placement: hero (السلايدر العلوي) أو section (بانر عريض بين صفوف الأقسام).
-- after_category_id: القسم الذي يظهر البانر بعده (null = بعد بطاقات الأقسام، قبل أول صف). آمن لإعادة التشغيل.
alter table banner_slides add column if not exists placement text not null default 'hero',
  add column if not exists after_category_id uuid references categories(id) on delete set null,
  add column if not exists text_align text not null default 'center',
  add column if not exists show_text boolean not null default true;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'banner_slides_placement_check') then
    alter table banner_slides add constraint banner_slides_placement_check check (placement in ('hero', 'section'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'banner_slides_text_align_check') then
    alter table banner_slides add constraint banner_slides_text_align_check check (text_align in ('start', 'center'));
  end if;
end $$;
create index if not exists banner_slides_placement_idx on banner_slides (placement, sort_order);
