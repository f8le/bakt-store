-- ============ شرائح البانر العلوي (سلايدر الرئيسية) ============
-- يعدّلها الأدمن من /admin/banner عبر السيرفر (service_role). العامة تقرأ الشرائح المفعّلة فقط.
create table banner_slides (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  subtitle text check (char_length(subtitle) <= 300),
  badge text check (char_length(badge) <= 60),                        -- شارة صغيرة فوق العنوان
  image_url text check (image_url ~ '^https://[^\s]+$' and char_length(image_url) <= 500),
  button_text text check (char_length(button_text) <= 40),
  -- رابط الزر: مسار داخلي يبدأ بـ / (وليس //) أو https فقط، فلا javascript: أو روابط مخادعة
  button_link text check (button_link ~ '^(/(?!/)[^\s]*|https://[^\s]+)$' and char_length(button_link) <= 500),
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index banner_slides_order_idx on banner_slides (sort_order, created_at);
create trigger t_banner_slides_u before update on banner_slides for each row execute function set_updated_at();

alter table banner_slides enable row level security;
revoke all on banner_slides from anon, authenticated;
create policy banner_slides_public on banner_slides for select to anon, authenticated using (is_active);
grant select on banner_slides to anon, authenticated;                  -- قراءة فقط؛ الكتابة من السيرفر
