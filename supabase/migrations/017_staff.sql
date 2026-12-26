-- ============ الموظفون: الصلاحيات، المتابعة، الإحالات، وصور الحسابات ============
-- الموظف يبقى role = 'customer' وصلاحياته في جدول staff، فلا يرث أي صلاحية أدمن (is_admin تبقى للمالك).
-- الجداول هنا للسيرفر فقط: لا يقرؤها ولا يكتبها أي عميل أو موظف مباشرة. آمن لإعادة التشغيل.

-- ---------- صورة الحساب (من مجموعة جاهزة، بلا رفع ملفات) ----------
alter table profiles add column if not exists avatar text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_avatar_check') then
    alter table profiles add constraint profiles_avatar_check check (avatar ~ '^cat-([1-9]|1[0-2])$');
  end if;
end $$;
grant update (avatar) on profiles to authenticated;                    -- سياسة profiles_update تقصرها على صفّه

create or replace view public_reviews as
select r.id, r.product_id, r.rating, r.comment, r.created_at, r.updated_at > r.created_at + interval '1 minute' as edited,
       coalesce(nullif(split_part(trim(p.full_name), ' ', 1), ''), 'عميل') as reviewer, p.avatar
from product_reviews r join profiles p on p.id = r.user_id
join products pr on pr.id = r.product_id and pr.is_active and pr.deleted_at is null;

-- ---------- الجداول ----------
create table if not exists staff (
  user_id uuid primary key references profiles(id) on delete cascade,
  permissions text[] not null default '{}' check (permissions <@ array['orders','products','inventory','customers','coupons','reviews','banner']),
  is_active boolean not null default true,
  ref_code text not null unique check (ref_code ~ '^[a-z0-9_-]{3,20}$'),   -- رابط الموظف: /?ref=
  coupon_id uuid unique references coupons(id) on delete set null,         -- كوبونه: الطلب به يُحسب له
  last_seen_at timestamptz,
  added_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
-- ثواني النشاط لكل يوم (بتوقيت الرياض)
create table if not exists staff_days (
  user_id uuid not null references staff(user_id) on delete cascade,
  day date not null,
  seconds int not null default 0 check (seconds between 0 and 86400),
  primary key (user_id, day)
);
create table if not exists order_referrals (
  order_id uuid primary key references orders(id) on delete cascade,
  staff_id uuid not null references staff(user_id) on delete cascade,
  source text not null check (source in ('link', 'coupon')),
  created_at timestamptz not null default now()
);
create index if not exists order_referrals_staff_idx on order_referrals (staff_id);
create index if not exists audit_logs_actor_idx on audit_logs (actor_id, id desc);
alter table staff enable row level security;
alter table staff_days enable row level security;
alter table order_referrals enable row level security;
revoke all on staff, staff_days, order_referrals from public, anon, authenticated;
grant all on staff, staff_days, order_referrals to service_role;

-- ---------- إضافة موظف بالبريد ----------
create or replace function staff_add(p_email text, p_permissions text[], p_actor uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare pr profiles;
begin
  select p.* into pr from profiles p join auth.users u on u.id = p.id where lower(u.email) = lower(btrim(p_email));
  if not found then raise exception 'user_not_found'; end if;
  if pr.role = 'admin' then raise exception 'is_admin'; end if;
  if pr.is_banned then raise exception 'is_banned'; end if;
  if exists (select 1 from staff where user_id = pr.id and is_active) then raise exception 'already_staff'; end if;
  insert into staff (user_id, permissions, ref_code, added_by)
  values (pr.id, p_permissions, substr(replace(gen_random_uuid()::text, '-', ''), 1, 8), p_actor)
  on conflict (user_id) do update set permissions = excluded.permissions, is_active = true;   -- عودة موظف سابق: يبقى سجله ورابطه
  return pr.id;
end $$;

-- ---------- نبضة النشاط ----------
-- الوقت من ساعة القاعدة فقط. النبضة كل 60 ثانية ما دام الموظف يستخدم الموقع، والفجوة الأطول لا تُحسب.
-- القفل على صف الموظف يمنع عدّ نفس الثواني مرتين من نافذتين.
create or replace function staff_ping(p_user uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare prev timestamptz; gap int; t timestamptz;
begin
  select last_seen_at into prev from staff where user_id = p_user and is_active for update;
  if not found then return false; end if;
  t := clock_timestamp();
  gap := floor(extract(epoch from t - prev));
  if gap < 1 then return true; end if;                                     -- نافذتان في نفس اللحظة
  update staff set last_seen_at = t where user_id = p_user;
  if gap <= 100 then
    insert into staff_days as d (user_id, day, seconds) values (p_user, (t at time zone 'Asia/Riyadh')::date, gap)
    on conflict (user_id, day) do update set seconds = least(d.seconds + excluded.seconds, 86400);
  end if;
  return true;
end $$;

-- ---------- نسبة الطلب للموظف ----------
-- صاحب الكوبون أولًا، ثم صاحب الرابط. لا يُحسب شراء الموظف لنفسه، ولا يتغيّر بعد تسجيله.
create or replace function attribute_order(p_order uuid, p_ref text default null) returns text
language plpgsql security definer set search_path = public as $$
declare o orders; s uuid; src text;
begin
  select * into o from orders where id = p_order and payment_status = 'pending';
  if not found then return null; end if;
  if o.coupon_id is not null then
    select user_id into s from staff where coupon_id = o.coupon_id and is_active and user_id <> o.user_id;
    src := 'coupon';
  end if;
  if s is null and p_ref is not null then
    select user_id into s from staff where ref_code = lower(p_ref) and is_active and user_id <> o.user_id;
    src := 'link';
  end if;
  if s is null then return null; end if;
  insert into order_referrals (order_id, staff_id, source) values (o.id, s, src) on conflict (order_id) do nothing;
  return src;
end $$;

-- ---------- تقرير الموظفين ----------
-- actions = العمليات المسجلة (بلا سجل الدخول)، والطلبات المدفوعة فقط
create or replace function admin_staff(p_days int default 30, p_user uuid default null)
returns table (user_id uuid, email text, full_name text, avatar text, permissions text[], is_active boolean, is_banned boolean,
               ref_code text, coupon_id uuid, coupon_code text, created_at timestamptz, last_seen_at timestamptz,
               seconds_today bigint, seconds bigint, actions bigint, orders bigint, customers bigint, revenue bigint)
language sql stable security definer set search_path = public as $$
  with r as (select (now() at time zone 'Asia/Riyadh')::date as today,
                    (now() at time zone 'Asia/Riyadh')::date - (least(greatest(p_days, 1), 365) - 1) as from_day),
  b as (select today, from_day, from_day::timestamp at time zone 'Asia/Riyadh' as from_ts from r)
  select s.user_id, u.email::text, p.full_name, p.avatar, s.permissions, s.is_active, p.is_banned, s.ref_code, s.coupon_id, c.code,
         s.created_at, s.last_seen_at,
         coalesce((select d.seconds from staff_days d where d.user_id = s.user_id and d.day = b.today), 0)::bigint,
         coalesce((select sum(d.seconds) from staff_days d where d.user_id = s.user_id and d.day >= b.from_day), 0)::bigint,
         (select count(*) from audit_logs a where a.actor_id = s.user_id and a.action <> 'admin.access' and a.created_at >= b.from_ts),
         coalesce(o.n, 0), coalesce(o.buyers, 0), coalesce(o.rev, 0)::bigint
  from b, staff s join profiles p on p.id = s.user_id join auth.users u on u.id = s.user_id
  left join coupons c on c.id = s.coupon_id
  left join lateral (select count(*) as n, count(distinct x.user_id) as buyers, sum(x.total_halalas) as rev
    from order_referrals f join orders x on x.id = f.order_id
    where f.staff_id = s.user_id and x.payment_status = 'paid' and x.created_at >= (select from_ts from b)) o on true
  where p_user is null or s.user_id = p_user
  order by s.is_active desc, s.created_at $$;

-- قائمة العملاء مع الصورة وعلامة الموظف
create or replace function admin_customers_v3(p_search text default null, p_limit int default 50, p_offset int default 0)
returns table (id uuid, email text, full_name text, role app_role, is_banned boolean, created_at timestamptz, orders_count bigint,
               total_spent bigint, total_count bigint, avatar text, is_staff boolean)
language sql stable security definer set search_path = public as $$
  select v.*, p.avatar, exists (select 1 from staff s where s.user_id = v.id and s.is_active)
  from admin_customers_v2(p_search, p_limit, p_offset) v join profiles p on p.id = v.id order by v.created_at desc $$;

revoke all on function staff_add(text, text[], uuid), staff_ping(uuid), attribute_order(uuid, text),
  admin_staff(int, uuid), admin_customers_v3(text, int, int) from public, anon, authenticated;
grant execute on function staff_add(text, text[], uuid), staff_ping(uuid), attribute_order(uuid, text),
  admin_staff(int, uuid), admin_customers_v3(text, int, int) to service_role;
