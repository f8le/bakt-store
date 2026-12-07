-- ============ الأقسام: صورة لكل قسم + إدارة كاملة من اللوحة ============
-- آمن لإعادة التشغيل: يتخطى ما هو موجود ويكمل الناقص
alter table categories add column if not exists image_url text,
  add column if not exists created_at timestamptz not null default now();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'categories_image_url_check') then
    alter table categories add constraint categories_image_url_check check (image_url ~ '^https://[^\s]+$' and char_length(image_url) <= 500);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'categories_name_check') then
    alter table categories add constraint categories_name_check check (char_length(name) between 1 and 60);
  end if;
end $$;

-- قائمة الأقسام للإدارة مع عدد المنتجات (الظاهرة والكلية)
create or replace function admin_categories()
returns table (id uuid, slug text, name text, image_url text, sort_order int, is_active boolean, products bigint, active_products bigint)
language sql stable security definer set search_path = public as $$
  select c.id, c.slug, c.name, c.image_url, c.sort_order, c.is_active,
         count(p.id) filter (where p.deleted_at is null),
         count(p.id) filter (where p.deleted_at is null and p.is_active)
  from categories c left join products p on p.category_id = c.id
  where c.deleted_at is null
  group by c.id order by c.sort_order, c.created_at $$;
revoke all on function admin_categories() from public, anon, authenticated;
