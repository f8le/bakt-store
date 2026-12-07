-- ============ الأقسام: صورة لكل قسم + إدارة كاملة من اللوحة ============
alter table categories add column image_url text check (image_url ~ '^https://[^\s]+$' and char_length(image_url) <= 500),
  add column created_at timestamptz not null default now();
alter table categories add constraint categories_name_check check (char_length(name) between 1 and 60);

-- قائمة الأقسام للإدارة مع عدد المنتجات (الظاهرة والكلية)
create function admin_categories()
returns table (id uuid, slug text, name text, image_url text, sort_order int, is_active boolean, products bigint, active_products bigint)
language sql stable security definer set search_path = public as $$
  select c.id, c.slug, c.name, c.image_url, c.sort_order, c.is_active,
         count(p.id) filter (where p.deleted_at is null),
         count(p.id) filter (where p.deleted_at is null and p.is_active)
  from categories c left join products p on p.category_id = c.id
  where c.deleted_at is null
  group by c.id order by c.sort_order, c.created_at $$;
revoke all on function admin_categories() from public, anon, authenticated;
