-- ============ أدوات الإدارة: الحظر، المشرفون، إعدادات المتجر، تقارير المبيعات ============

-- ---------- حظر العملاء ----------
-- المحظور يدخل حسابه ويرى منتجاته المدفوعة، لكنه لا يُنشئ طلبات ولا يكتب تقييمات.
-- العمود محمي: العميل لا يملك صلاحية UPDATE عليه (المسموح full_name و phone فقط منذ 001).
alter table profiles add column is_banned boolean not null default false,
  add column banned_at timestamptz, add column ban_reason text check (char_length(ban_reason) <= 300);

create function block_banned() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from profiles where id = new.user_id and is_banned) then
    raise exception 'account_banned' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger orders_block_banned before insert on orders for each row execute function block_banned();
create trigger reviews_block_banned before insert or update on product_reviews for each row execute function block_banned();

-- ---------- المشرفون ----------
-- تغيير الدور من السيرفر فقط، مع منع إزالة آخر مشرف (قفل لتفادي سباق إزالة مشرفَين معًا)
create function set_user_role(p_user uuid, p_role app_role) returns void
language plpgsql security definer set search_path = public as $$
declare cur app_role;
begin
  perform pg_advisory_xact_lock(hashtext('set_user_role'));
  select role into cur from profiles where id = p_user for update;
  if not found then raise exception 'user_not_found'; end if;
  if cur = p_role then return; end if;
  if cur = 'admin' and p_role <> 'admin' and (select count(*) from profiles where role = 'admin') <= 1 then
    raise exception 'last_admin';
  end if;
  update profiles set role = p_role where id = p_user;
end $$;

-- تفاصيل عميل واحد للإدارة
create function admin_customer(p_id uuid)
returns table (id uuid, email text, full_name text, phone text, role app_role, is_banned boolean, banned_at timestamptz, ban_reason text,
               created_at timestamptz, last_sign_in_at timestamptz, orders_paid bigint, total_spent bigint, reviews bigint)
language sql stable security definer set search_path = public as $$
  select pr.id, u.email::text, pr.full_name, pr.phone, pr.role, pr.is_banned, pr.banned_at, pr.ban_reason, pr.created_at, u.last_sign_in_at,
         (select count(*) from orders o where o.user_id = pr.id and o.payment_status = 'paid'),
         (select coalesce(sum(total_halalas), 0)::bigint from orders o where o.user_id = pr.id and o.payment_status = 'paid'),
         (select count(*) from product_reviews r where r.user_id = pr.id)
  from profiles pr join auth.users u on u.id = pr.id where pr.id = p_id $$;

-- قائمة العملاء مع الحظر (نسخة من admin_customers مع عمود is_banned)
create function admin_customers_v2(p_search text default null, p_limit int default 50, p_offset int default 0)
returns table (id uuid, email text, full_name text, role app_role, is_banned boolean, created_at timestamptz, orders_count bigint, total_spent bigint, total_count bigint)
language sql stable security definer set search_path = public as $$
  select pr.id, u.email::text, pr.full_name, pr.role, pr.is_banned, pr.created_at,
         count(o.id) filter (where o.payment_status = 'paid'),
         coalesce(sum(o.total_halalas) filter (where o.payment_status = 'paid'), 0)::bigint,
         count(*) over ()
  from profiles pr
  join auth.users u on u.id = pr.id
  left join orders o on o.user_id = pr.id,
  lateral (select '%' || replace(replace(replace(coalesce(p_search, ''), E'\\', E'\\\\'), '%', E'\\%'), '_', E'\\_') || '%' as pat) s
  where coalesce(btrim(p_search), '') = '' or u.email ilike s.pat or pr.full_name ilike s.pat
  group by pr.id, u.email, pr.full_name, pr.role, pr.is_banned, pr.created_at
  order by pr.created_at desc limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0) $$;

-- ---------- تقرير المبيعات اليومي ----------
-- كل يوم في الفترة (حتى لو بلا مبيعات) بتوقيت الرياض، للفترة الحالية والسابقة للمقارنة
create function admin_sales_daily(p_days int default 30)
returns table (day date, revenue bigint, orders bigint)
language sql stable security definer set search_path = public as $$
  with d as (select least(greatest(p_days, 1), 365) as n),
  days as (select generate_series((now() at time zone 'Asia/Riyadh')::date - (select n * 2 - 1 from d),
                                  (now() at time zone 'Asia/Riyadh')::date, interval '1 day')::date as day)
  select days.day, coalesce(sum(o.total_halalas), 0)::bigint, count(o.id)
  from days left join orders o on o.payment_status = 'paid' and (o.created_at at time zone 'Asia/Riyadh')::date = days.day
  group by days.day order by days.day $$;

-- ---------- إعدادات المتجر ----------
-- صف واحد فقط (id = 1). قراءة عامة، والكتابة من السيرفر بعد التحقق من الأدمن.
create table store_settings (
  id int primary key default 1 check (id = 1),
  whatsapp text check (whatsapp ~ '^[1-9][0-9]{7,14}$'),                  -- صيغة دولية بلا + أو أصفار
  support_email text check (support_email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' and char_length(support_email) <= 120),
  tagline text check (char_length(tagline) <= 160),
  updated_at timestamptz not null default now()
);
insert into store_settings (id) values (1);
create trigger t_store_settings_u before update on store_settings for each row execute function set_updated_at();
alter table store_settings enable row level security;
revoke all on store_settings from anon, authenticated;
create policy store_settings_public on store_settings for select to anon, authenticated using (true);
grant select on store_settings to anon, authenticated;

revoke all on function block_banned(), set_user_role(uuid, app_role), admin_customer(uuid),
  admin_customers_v2(text, int, int), admin_sales_daily(int) from public, anon, authenticated;
