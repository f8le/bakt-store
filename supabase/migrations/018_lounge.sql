-- ============ الاستراحة: شات، ألعاب، نقاط، تحديات، صدارة، وجوائز ============
-- المتصفح يستدعي دوال lounge_* فقط. الجداول بلا أي صلاحية مباشرة، والنقاط والنتائج تُحسب هنا.
-- الزائر يُعرَّف برمز سري في جهازه (نخزن بصمته فقط)، والمسجّل بحسابه. آمن لإعادة التشغيل.

-- ---------- الكوبونات: خصم بالنسبة، وكوبون لعميل محدد ----------
alter table coupons alter column amount_halalas drop not null;
alter table coupons add column if not exists percent int check (percent between 1 and 90),
  add column if not exists user_id uuid references auth.users(id) on delete cascade;     -- null = للجميع
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'coupons_kind_check') then
    alter table coupons add constraint coupons_kind_check check ((amount_halalas is null) <> (percent is null));
  end if;
end $$;

create or replace function coupon_eval(p_user_id uuid, p_code text, p_items jsonb, out coupon_id uuid, out discount int, out err text)
language plpgsql stable security definer set search_path = public as $$
declare c coupons; subtotal int; eligible int; used int;
begin
  discount := 0;
  select * into c from coupons where code = upper(btrim(p_code)) and is_active;
  if not found or (c.user_id is not null and c.user_id is distinct from p_user_id) then err := 'coupon_invalid'; return; end if;
  coupon_id := c.id;
  if c.expires_at is not null and c.expires_at <= now() then err := 'coupon_expired'; return; end if;
  if c.max_uses is not null then
    select count(*) into used from orders o where o.coupon_id = c.id
      and (o.payment_status = 'paid' or (o.payment_status = 'pending' and o.created_at > now() - interval '30 minutes'));
    if used >= c.max_uses then err := 'coupon_used_up'; return; end if;
  end if;
  if c.once_per_customer and exists (select 1 from orders o where o.coupon_id = c.id and o.user_id = p_user_id
      and (o.payment_status = 'paid' or (o.payment_status = 'pending' and o.created_at > now() - interval '30 minutes'))) then
    err := 'coupon_already_used'; return;
  end if;
  select sum(l.line_total), sum(l.line_total) filter (where c.applies_to_all or exists
           (select 1 from coupon_products cp where cp.coupon_id = c.id and cp.product_id = l.product_id))
    into subtotal, eligible from cart_lines(p_items) l;
  -- الخصم لا يتجاوز قيمة المنتجات المشمولة، ويبقى الإجمالي ≥ 1 ر.س (حد بوابة الدفع)
  discount := least(coalesce(c.amount_halalas, floor(coalesce(eligible, 0)::numeric * c.percent / 100)::int), coalesce(eligible, 0), subtotal - 100);
  if discount <= 0 then discount := 0; err := 'coupon_not_applicable'; end if;
end $$;

drop function if exists admin_coupons();
create function admin_coupons()
returns table (id uuid, code text, amount_halalas int, expires_at timestamptz, max_uses int, once_per_customer boolean,
               applies_to_all boolean, is_active boolean, created_at timestamptz, used_paid bigint, product_names text[], percent int, for_user text)
language sql stable security definer set search_path = public as $$
  select c.id, c.code, c.amount_halalas, c.expires_at, c.max_uses, c.once_per_customer, c.applies_to_all, c.is_active, c.created_at,
         (select count(*) from orders o where o.coupon_id = c.id and o.payment_status = 'paid'),
         (select array_agg(p.name order by p.name) from coupon_products cp join products p on p.id = cp.product_id where cp.coupon_id = c.id),
         c.percent, (select coalesce(nullif(p.full_name, ''), u.email::text) from auth.users u left join profiles p on p.id = u.id where u.id = c.user_id)
  from coupons c order by c.created_at desc $$;
revoke all on function admin_coupons() from public, anon, authenticated;
grant execute on function admin_coupons() to service_role;

-- ---------- الجداول ----------
create sequence if not exists lounge_rev;                              -- يزيد مع كل تغيير، فيطلب المتصفح الجديد فقط
create table if not exists lounge_players (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references profiles(id) on delete cascade,
  token_hash text unique,
  name text not null check (char_length(name) between 2 and 20),
  xp int not null default 0 check (xp >= 0),
  buys int not null default 0,                                         -- طلبات مدفوعة (للشارة)
  is_banned boolean not null default false,
  ip_hash text,
  last_seen_at timestamptz not null default now(),
  last_msg_at timestamptz, last_act_at timestamptz, last_body text,
  created_at timestamptz not null default now(),
  check ((user_id is null) <> (token_hash is null))
);
create unique index if not exists lounge_players_name_idx on lounge_players (lower(name));
create index if not exists lounge_players_seen_idx on lounge_players (last_seen_at);
create index if not exists lounge_players_ip_idx on lounge_players (ip_hash, created_at);
create table if not exists lounge_matches (
  id uuid primary key default gen_random_uuid(),
  game text not null check (game in ('xo', 'rps')),
  p1 uuid not null references lounge_players(id) on delete cascade,
  p2 uuid references lounge_players(id) on delete cascade,
  status text not null default 'open' check (status in ('open', 'playing', 'done', 'cancelled')),
  board text not null default '.........',                             -- إكس أو
  turn int not null default 1 check (turn in (1, 2)),
  m1 int, m2 int, s1 int not null default 0, s2 int not null default 0, rounds int not null default 0, last jsonb,  -- حجر ورقة مقص
  winner int check (winner in (0, 1, 2)),                              -- 0 = تعادل
  deadline timestamptz not null,
  xp1 int not null default 0, xp2 int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists lounge_matches_p1_idx on lounge_matches (p1, created_at desc);
create index if not exists lounge_matches_p2_idx on lounge_matches (p2, created_at desc);
create table if not exists lounge_messages (
  id bigint generated always as identity primary key,
  rev bigint not null default nextval('lounge_rev'),
  touched_at timestamptz not null default clock_timestamp(),
  kind text not null default 'chat' check (kind in ('chat', 'order', 'challenge', 'prize')),
  player_id uuid references lounge_players(id) on delete cascade,
  match_id uuid references lounge_matches(id) on delete cascade,
  body text not null default '',
  is_deleted boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists lounge_messages_rev_idx on lounge_messages (rev);
create index if not exists lounge_messages_touched_idx on lounge_messages (touched_at);
create index if not exists lounge_messages_kind_idx on lounge_messages (kind, id desc);
create index if not exists lounge_messages_player_idx on lounge_messages (player_id, created_at desc);
create table if not exists lounge_reactions (
  message_id bigint not null references lounge_messages(id) on delete cascade,
  player_id uuid not null references lounge_players(id) on delete cascade,
  emoji text not null check (emoji in ('🔥', '😂', '🎮', '❤️', '⏳')),
  primary key (message_id, player_id, emoji)
);
create table if not exists lounge_xp (
  player_id uuid not null references lounge_players(id) on delete cascade,
  reason text not null, ref text not null, xp int not null check (xp > 0),
  created_at timestamptz not null default now(),
  primary key (player_id, reason, ref)
);
create index if not exists lounge_xp_time_idx on lounge_xp (created_at);
create table if not exists lounge_days (
  player_id uuid not null references lounge_players(id) on delete cascade, day date not null,
  msgs int not null default 0, correct int not null default 0, played int not null default 0, wins int not null default 0,
  primary key (player_id, day)
);
create table if not exists lounge_questions (id int generated always as identity primary key, q text not null unique, options text[] not null check (cardinality(options) = 4)); -- الأول هو الصحيح
create table if not exists lounge_rounds (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('quiz', 'type')),
  q text not null, options text[], answer int,
  starts_at timestamptz not null default now(), ends_at timestamptz not null
);
create index if not exists lounge_rounds_kind_idx on lounge_rounds (kind, id desc);
create table if not exists lounge_answers (
  round_id bigint not null references lounge_rounds(id) on delete cascade,
  player_id uuid not null references lounge_players(id) on delete cascade,
  choice int, correct boolean not null, ms int not null, xp int not null default 0,
  primary key (round_id, player_id)
);
create table if not exists lounge_prizes (
  week date not null, rank int not null check (rank between 1 and 3),
  user_id uuid not null references profiles(id) on delete cascade,
  coupon_id uuid not null references coupons(id) on delete cascade,
  xp int not null, created_at timestamptz not null default now(),
  primary key (week, rank)
);
create table if not exists lounge_salt (one boolean primary key default true check (one), salt text not null default gen_random_uuid()::text);
insert into lounge_salt default values on conflict do nothing;

do $$ declare t text; begin
  foreach t in array array['players','matches','messages','reactions','xp','days','questions','rounds','answers','prizes','salt'] loop
    execute format('alter table lounge_%s enable row level security', t);
    execute format('revoke all on lounge_%s from public, anon, authenticated', t);
    execute format('grant all on lounge_%s to service_role', t);
  end loop;
end $$;
revoke all on sequence lounge_rev from public, anon, authenticated;

-- ---------- أدوات داخلية ----------
create or replace function lounge_today() returns date language sql stable as $$ select (now() at time zone 'Asia/Riyadh')::date $$;
-- الأسبوع يبدأ الأحد 12 منتصف الليل بتوقيت الرياض
create or replace function lounge_week(p timestamptz default now()) returns date language sql stable as $$
  select (date_trunc('week', (p at time zone 'Asia/Riyadh') + interval '1 day') - interval '1 day')::date $$;
create or replace function lounge_week_at(p date) returns timestamptz language sql stable as $$ select p::timestamp at time zone 'Asia/Riyadh' $$;

create or replace function lounge_ip() returns text language plpgsql stable security definer set search_path = public as $$
declare h json; ip text;
begin
  h := nullif(current_setting('request.headers', true), '')::json;
  ip := coalesce(h->>'cf-connecting-ip', btrim(split_part(h->>'x-forwarded-for', ',', 1)));
  if coalesce(ip, '') = '' then return null; end if;
  return md5((select salt from lounge_salt) || ip);
end $$;

create or replace function lounge_is_team(p_user uuid) returns boolean language sql stable security definer set search_path = public as $$
  select p_user is not null and (exists (select 1 from profiles where id = p_user and role = 'admin') or exists (select 1 from staff where user_id = p_user and is_active)) $$;

-- يمنح نقاطًا مرة واحدة لكل (سبب، مرجع) وبحد يومي للسبب. يعيد ما مُنح فعلًا
create or replace function lounge_give(p_player uuid, p_reason text, p_ref text, p_xp int, p_cap int default null) returns int
language plpgsql security definer set search_path = public as $$
declare done int; n int;
begin
  perform 1 from lounge_players where id = p_player for update;
  if p_cap is not null then
    select coalesce(sum(xp), 0) into done from lounge_xp where player_id = p_player and reason = p_reason and created_at >= lounge_week_at(lounge_today());
    p_xp := least(p_xp, p_cap - done);
  end if;
  if p_xp <= 0 then return 0; end if;
  insert into lounge_xp (player_id, reason, ref, xp) values (p_player, p_reason, p_ref, p_xp) on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then return 0; end if;
  update lounge_players set xp = xp + p_xp where id = p_player;
  return p_xp;
end $$;

-- عداد اليوم + منح التحدي عند اكتماله. الأهداف مطابقة لـ src/lib/lounge.ts
create or replace function lounge_bump(p_player uuid, p_field text) returns void language plpgsql security definer set search_path = public as $$
declare d lounge_days; t text := lounge_today()::text;
begin
  insert into lounge_days (player_id, day, msgs, correct, played, wins)
  values (p_player, lounge_today(), (p_field = 'msgs')::int, (p_field = 'correct')::int, (p_field = 'played')::int, (p_field = 'wins')::int)
  on conflict (player_id, day) do update set msgs = lounge_days.msgs + excluded.msgs, correct = lounge_days.correct + excluded.correct,
    played = lounge_days.played + excluded.played, wins = lounge_days.wins + excluded.wins
  returning * into d;
  if d.msgs >= 5 then perform lounge_give(p_player, 'quest_chat', t, 30); end if;
  if d.correct >= 5 then perform lounge_give(p_player, 'quest_quiz', t, 50); end if;
  if d.played >= 3 then perform lounge_give(p_player, 'quest_play', t, 40); end if;
  if d.wins >= 1 then perform lounge_give(p_player, 'quest_win', t, 50); end if;
end $$;

-- طلبات العميل: عدد المدفوع للشارة، و500 نقطة لكل طلب سُلّم (وتُسحب إن استُرد)
create or replace function lounge_orders(p_player uuid, p_user uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform 1 from lounge_players where id = p_player for update;
  delete from lounge_xp x where x.player_id = p_player and x.reason = 'order'
    and not exists (select 1 from orders o where o.id::text = x.ref and o.payment_status = 'paid' and o.fulfillment_status = 'fulfilled');
  insert into lounge_xp (player_id, reason, ref, xp, created_at)
  select p_player, 'order', o.id::text, 500, least(o.updated_at, now()) from orders o
  where o.user_id = p_user and o.payment_status = 'paid' and o.fulfillment_status = 'fulfilled' on conflict do nothing;
  update lounge_players set buys = (select count(*) from orders o where o.user_id = p_user and o.payment_status = 'paid') where id = p_player;
end $$;
-- xp = المجموع دائمًا، ولو حُذفت سجلات قديمة: نعدّل بالفرق فقط
create or replace function lounge_xp_del() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' and old.reason = 'order' then update lounge_players set xp = greatest(xp - old.xp, 0) where id = old.player_id;
  elsif tg_op = 'INSERT' and new.reason = 'order' then update lounge_players set xp = xp + new.xp where id = new.player_id; end if;
  return null;
end $$;
drop trigger if exists t_lounge_xp on lounge_xp;
create trigger t_lounge_xp after insert or delete on lounge_xp for each row execute function lounge_xp_del();

-- يعيد اللاعب الحالي (وينشئه عند أول دخول إن طُلب)
create or replace function lounge_me(p_token text, p_create boolean default false) returns lounge_players
language plpgsql security definer set search_path = public as $$
declare me lounge_players; uid uuid := auth.uid(); h text; ip text; nm text; pre text[] := array['Gamer','Otaku','Player','Ninja','Senpai','Shadow'];
begin
  if uid is not null then
    if exists (select 1 from profiles where id = uid and is_banned) then raise exception 'lounge_banned'; end if;
    select * into me from lounge_players where user_id = uid;
  else
    if coalesce(p_token, '') !~ '^[A-Za-z0-9_-]{32,80}$' then raise exception 'lounge_token'; end if;
    h := encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
    select * into me from lounge_players where token_hash = h;
  end if;
  if me.id is not null then
    if me.is_banned then raise exception 'lounge_banned'; end if;
    return me;
  end if;
  if not p_create then raise exception 'lounge_token'; end if;
  ip := lounge_ip();
  if uid is null and ip is not null then
    if exists (select 1 from lounge_players where ip_hash = ip and user_id is null and is_banned and last_seen_at > now() - interval '24 hours') then raise exception 'lounge_banned'; end if;
    if (select count(*) from lounge_players where ip_hash = ip and user_id is null and created_at > now() - interval '1 hour') >= 30 then raise exception 'lounge_busy'; end if;
  end if;
  for i in 1..20 loop
    nm := pre[1 + floor(random() * cardinality(pre))::int] || '_' || (100 + floor(random() * case when i < 6 then 900 else 99900 end))::int;
    insert into lounge_players (user_id, token_hash, name, ip_hash) values (uid, case when uid is null then h end, nm, ip) on conflict do nothing returning * into me;
    exit when me.id is not null;
    select * into me from lounge_players where user_id = uid or token_hash = h;   -- نافذتان معًا
    exit when me.id is not null;
  end loop;
  if me.id is null then raise exception 'lounge_busy'; end if;
  if uid is not null then perform lounge_orders(me.id, uid); select * into me from lounge_players where id = me.id; end if;
  return me;
end $$;

create or replace function lounge_touch_match(p_match uuid) returns void language sql security definer set search_path = public as $$
  update lounge_messages set rev = nextval('lounge_rev'), touched_at = clock_timestamp() where match_id = p_match $$;

-- ينهي المباراة ويمنح النقاط. بلا نقاط لنفس الشبكة، وبحد 3 مباريات يوميًا مع نفس الخصم (ضد اللعب مع النفس)
create or replace function lounge_finish(p_id uuid, p_winner int) returns void language plpgsql security definer set search_path = public as $$
declare m lounge_matches; a lounge_players; b lounge_players; win int; fair boolean; x1 int := 0; x2 int := 0; n int;
begin
  update lounge_matches set status = 'done', winner = p_winner where id = p_id and status = 'playing' returning * into m;
  if m.id is null then return; end if;
  select * into a from lounge_players where id = m.p1; select * into b from lounge_players where id = m.p2;
  select count(*) into n from lounge_matches where status = 'done' and id <> m.id and created_at >= lounge_week_at(lounge_today())
    and least(p1, p2) = least(m.p1, m.p2) and greatest(p1, p2) = greatest(m.p1, m.p2);
  fair := n < 3 and (a.ip_hash is null or b.ip_hash is null or a.ip_hash <> b.ip_hash);
  if fair then
    win := case m.game when 'xo' then 30 else 20 end;
    -- ترتيب ثابت للقفل حتى لا تتشابك مباراتان
    if m.p1 < m.p2 then
      x1 := lounge_give(m.p1, 'match', m.id::text, case p_winner when 1 then win when 0 then 10 else 5 end, 200);
      x2 := lounge_give(m.p2, 'match', m.id::text, case p_winner when 2 then win when 0 then 10 else 5 end, 200);
      perform lounge_bump(m.p1, 'played'); perform lounge_bump(m.p2, 'played');
    else
      x2 := lounge_give(m.p2, 'match', m.id::text, case p_winner when 2 then win when 0 then 10 else 5 end, 200);
      x1 := lounge_give(m.p1, 'match', m.id::text, case p_winner when 1 then win when 0 then 10 else 5 end, 200);
      perform lounge_bump(m.p2, 'played'); perform lounge_bump(m.p1, 'played');
    end if;
    if p_winner = 1 then perform lounge_bump(m.p1, 'wins'); elsif p_winner = 2 then perform lounge_bump(m.p2, 'wins'); end if;
    update lounge_matches set xp1 = x1, xp2 = x2 where id = m.id;
  end if;
  perform lounge_touch_match(m.id);
end $$;

-- انتهاء الوقت: تحدٍّ لم يُقبل يُلغى، ومن لم يلعب دوره يخسر
create or replace function lounge_tick(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare m lounge_matches;
begin
  select * into m from lounge_matches where id = p_id and status in ('open', 'playing') and deadline < now() for update skip locked;
  if not found then return; end if;
  if m.status = 'open' or (m.game = 'rps' and m.m1 is null and m.m2 is null) then
    update lounge_matches set status = 'cancelled' where id = m.id; perform lounge_touch_match(m.id);
  elsif m.game = 'xo' then perform lounge_finish(m.id, 3 - m.turn);
  else perform lounge_finish(m.id, case when m.m1 is not null then 1 else 2 end); end if;
end $$;

create or replace function lounge_current(p_player uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare i uuid;
begin
  for i in select id from lounge_matches where (p1 = p_player or p2 = p_player) and status in ('open', 'playing') and deadline < now() loop perform lounge_tick(i); end loop;
  select id into i from lounge_matches where (p1 = p_player or p2 = p_player) and status in ('open', 'playing') order by created_at desc limit 1;
  return i;
end $$;

create or replace function lounge_match_json(p_id uuid, p_player uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', m.id, 'game', m.game, 'status', m.status, 'side', s.side, 'opp', o.name, 'opp_avatar', op.avatar,
    'left', greatest(0, extract(epoch from m.deadline - now()) * 1000)::int,
    'board', m.board, 'mine', m.turn = s.side,
    'my_score', case s.side when 1 then m.s1 else m.s2 end, 'opp_score', case s.side when 1 then m.s2 else m.s1 end, 'rounds', m.rounds,
    'my_pick', case s.side when 1 then m.m1 else m.m2 end, 'opp_ready', (case s.side when 1 then m.m2 else m.m1 end) is not null,   -- لا نكشف اختياره
    'last', case when m.last is not null then jsonb_build_array(m.last->(s.side - 1), m.last->(2 - s.side)) end,
    'result', case when m.status = 'done' then case m.winner when 0 then 'draw' when s.side then 'win' else 'lose' end end,
    'xp', case s.side when 1 then m.xp1 else m.xp2 end)
  from lounge_matches m cross join lateral (select case when m.p1 = p_player then 1 else 2 end as side) s
  left join lounge_players o on o.id = case s.side when 1 then m.p2 else m.p1 end left join profiles op on op.id = o.user_id
  where m.id = p_id and p_player in (m.p1, m.p2) $$;

-- الجولة الجماعية الحالية، وتبدأ جولة جديدة بعد عرض النتيجة 5 ثوانٍ
create or replace function lounge_round(p_kind text, p_player uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare r lounge_rounds; qn lounge_questions; ord int[]; w text; over boolean; words text[] := array[
  'هجوم العمالقة','قاتل الشياطين','ون بيس','ناروتو','دراغون بول','المحقق كونان','جوجوتسو كايسن','هنتر هنتر','القناص','مذكرة الموت',
  'كود خصم','طلبك في الطريق','الاستراحة مشتعلة','قيم باس','كرانشي رول','لاعب محترف','أسطورة الاستراحة','جاهز للتحدي','الجولة الأخيرة','ضربة قاضية',
  'سرعة البرق','مين يقدر علي','يد التحكم','خريطة الكنز','الزعيم الأخير','عالم مفتوح','لوحة المفاتيح','بطل الخارقين','حلقة جديدة','موسم جديد',
  'فوز مستحق','نقاط الخبرة','المركز الأول','تحدي الأصدقاء','وقت اللعب','مرحلة سرية','صندوق الجوائز','سيف الظلام','قوة خارقة','لا تستسلم',
  'ملك القراصنة','قرية الورق','التنين الأبيض','سباق السيارات','ركلة جزاء','كرة قدم','حارس المرمى','ليلة سعيدة','قهوة وأنمي','استراحة محارب'];
begin
  select * into r from lounge_rounds where kind = p_kind order by id desc limit 1;
  if r.id is null or r.ends_at + interval '5 seconds' < now() then
    perform pg_advisory_xact_lock(hashtext('lounge_' || p_kind));
    select * into r from lounge_rounds where kind = p_kind order by id desc limit 1;
    if r.id is null or r.ends_at + interval '5 seconds' < now() then
      if p_kind = 'quiz' then
        select * into qn from lounge_questions where q not in (select x.q from lounge_rounds x where x.kind = 'quiz' order by x.id desc limit 30) order by random() limit 1;
        select array_agg(g order by random()) into ord from generate_series(1, 4) g;
        insert into lounge_rounds (kind, q, options, answer, ends_at)
        values ('quiz', qn.q, array[qn.options[ord[1]], qn.options[ord[2]], qn.options[ord[3]], qn.options[ord[4]]], array_position(ord, 1) - 1, now() + interval '15 seconds') returning * into r;
      else
        select x into w from unnest(words) x where x not in (select y.q from lounge_rounds y where y.kind = 'type' order by y.id desc limit 15) order by random() limit 1;
        insert into lounge_rounds (kind, q, ends_at) values ('type', w, now() + interval '30 seconds') returning * into r;
      end if;
    end if;
  end if;
  over := r.ends_at <= now();
  return jsonb_build_object('id', r.id, 'kind', r.kind, 'q', r.q, 'options', to_jsonb(r.options), 'over', over,
    'left', greatest(0, extract(epoch from case when over then r.ends_at + interval '5 seconds' else r.ends_at end - now()) * 1000)::int,
    'answer', case when over then r.answer end,
    'mine', (select jsonb_build_object('choice', a.choice, 'correct', case when over then a.correct end, 'xp', case when over then a.xp end) from lounge_answers a where a.round_id = r.id and a.player_id = p_player),
    'count', (select count(*) from lounge_answers a where a.round_id = r.id),
    'top', case when over then (select coalesce(jsonb_agg(t), '[]') from (select p.name, a.ms, a.xp from lounge_answers a join lounge_players p on p.id = a.player_id
             where a.round_id = r.id and a.correct order by a.ms limit 3) t) end);
end $$;

create or replace function lounge_norm(t text) returns text language sql immutable as $$
  select lower(regexp_replace(translate(regexp_replace(coalesce(t, ''), '[ًٌٍَُِّْـ]', '', 'g'), 'أإآىة', 'ااايه'), '\s+', ' ', 'g')) $$;

-- صدارة الأسبوع: المسجّلون فقط، بلا فريق المتجر ولا المحظورين
create or replace function lounge_top(p_week date, p_limit int default 10)
returns table (rank bigint, player_id uuid, user_id uuid, name text, avatar text, xp bigint, total int, buys int)
language sql stable security definer set search_path = public as $$
  select row_number() over (order by sum(x.xp) desc, max(x.created_at)), p.id, p.user_id, p.name, pr.avatar, sum(x.xp), p.xp, p.buys
  from lounge_xp x join lounge_players p on p.id = x.player_id join profiles pr on pr.id = p.user_id
  where x.created_at >= lounge_week_at(p_week) and x.created_at < lounge_week_at(p_week + 7)
    and not p.is_banned and not pr.is_banned and not lounge_is_team(p.user_id)
  group by p.id, pr.avatar order by 1 limit p_limit $$;

-- ---------- ما يستدعيه المتصفح ----------
create or replace function lounge_online() returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from lounge_players where last_seen_at > now() - interval '60 seconds' and not is_banned $$;

-- للزر العائم في المتجر: عدد المتواجدين وآخر التسليمات (بلا أي بيانات عن المشتري)
create or replace function lounge_pulse(p_after bigint default 0) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('online', lounge_online(),
    'last', coalesce((select max(id) from lounge_messages where kind = 'order'), 0),
    'events', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'body', t.body) order by t.id) from
      (select id, body from lounge_messages where kind = 'order' and not is_deleted and id > p_after and created_at > now() - interval '10 minutes' order by id desc limit 3) t), '[]')) $$;

create or replace function lounge_sync(p_token text, p_after bigint default 0, p_view text default 'chat', p_match uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me lounge_players; msgs jsonb; ex jsonb := '{}'; r bigint; d lounge_days; cur uuid; team boolean; wk date := lounge_week();
begin
  me := lounge_me(p_token, true);
  if me.last_seen_at < now() - interval '15 seconds' or me.last_seen_at = me.created_at then
    update lounge_players set last_seen_at = clock_timestamp(), ip_hash = coalesce(lounge_ip(), ip_hash) where id = me.id;
    if lounge_give(me.id, 'quest_login', lounge_today()::text, 20) > 0 then select * into me from lounge_players where id = me.id; end if;
  end if;
  if random() < 0.002 then
    delete from lounge_messages where created_at < now() - interval '7 days';
    delete from lounge_rounds where ends_at < now() - interval '2 days';
    delete from lounge_matches where created_at < now() - interval '2 days';
    delete from lounge_players where user_id is null and not is_banned and last_seen_at < now() - interval '30 days';
    delete from lounge_xp where reason <> 'order' and created_at < now() - interval '60 days';
    delete from lounge_days where day < lounge_today() - 7;
  end if;
  cur := lounge_current(me.id);
  team := lounge_is_team(me.user_id);
  -- المتغيّر منذ آخر رقم، ومعه آخر ثوانٍ احتياطًا لمعاملات انتهت بغير ترتيبها
  select max(t.rev), jsonb_agg(case when t.is_deleted then jsonb_build_object('id', t.id, 'del', true) else jsonb_build_object(
      'id', t.id, 'kind', t.kind, 'body', t.body, 'at', (extract(epoch from t.created_at) * 1000)::bigint, 'by', t.player_id, 'name', p.name, 'xp', p.xp, 'avatar', pr.avatar,
      'badge', case when lounge_is_team(p.user_id) then 'team' when p.buys >= 3 then 'vip' when p.buys > 0 then 'customer' end,
      're', (select jsonb_object_agg(e.emoji, e.n) from (select emoji, count(*) n from lounge_reactions where message_id = t.id group by emoji) e),
      'my', (select jsonb_agg(emoji) from lounge_reactions where message_id = t.id and player_id = me.id),
      'match', case when m.id is not null then jsonb_build_object('id', m.id, 'game', m.game,
         'status', case when m.status = 'open' and m.deadline < now() then 'cancelled' else m.status end, 'p2', p2.name,
         'winner', case m.winner when 1 then p.name when 2 then p2.name when 0 then '' end) end) end order by t.id)
    into r, msgs
  from (select * from lounge_messages x where (x.rev > p_after or x.touched_at > clock_timestamp() - interval '6 seconds') and (p_after > 0 or not x.is_deleted) order by x.id desc limit 60) t
  left join lounge_players p on p.id = t.player_id left join profiles pr on pr.id = p.user_id
  left join lounge_matches m on m.id = t.match_id left join lounge_players p2 on p2.id = m.p2;

  if p_view in ('quiz', 'type') then ex := jsonb_build_object('round', lounge_round(p_view, me.id));
  elsif p_view = 'quests' then
    select * into d from lounge_days where player_id = me.id and day = lounge_today();
    ex := jsonb_build_object('quests', jsonb_build_object('login', 1, 'chat', coalesce(d.msgs, 0), 'quiz', coalesce(d.correct, 0), 'play', coalesce(d.played, 0), 'win', coalesce(d.wins, 0),
      'orders', (select count(*) from lounge_xp where player_id = me.id and reason = 'order')));
  elsif p_view = 'board' then
    ex := jsonb_build_object('board', jsonb_build_object(
      'ends', extract(epoch from lounge_week_at(wk + 7) - now())::int,
      'rows', (select coalesce(jsonb_agg(jsonb_build_object('rank', t.rank, 'name', t.name, 'avatar', t.avatar, 'xp', t.xp, 'total', t.total, 'badge', case when t.buys >= 3 then 'vip' when t.buys > 0 then 'customer' end, 'me', t.player_id = me.id) order by t.rank), '[]') from lounge_top(wk) t),
      'mine', (select coalesce(sum(xp), 0) from lounge_xp where player_id = me.id and created_at >= lounge_week_at(wk)),
      'prize', (select jsonb_build_object('rank', z.rank, 'code', c.code, 'percent', c.percent, 'expires', (extract(epoch from c.expires_at) * 1000)::bigint)
        from lounge_prizes z join coupons c on c.id = z.coupon_id where z.user_id = me.user_id and c.is_active and c.expires_at > now()
          and not exists (select 1 from orders o where o.coupon_id = c.id and o.payment_status = 'paid') order by z.week desc limit 1)));
  end if;
  select * into me from lounge_players where id = me.id;
  return ex || jsonb_build_object('rev', greatest(coalesce(r, 0), p_after), 'online', lounge_online(), 'messages', coalesce(msgs, '[]'),
    'match', lounge_match_json(coalesce(cur, p_match), me.id),
    'me', jsonb_build_object('id', me.id, 'name', me.name, 'xp', me.xp, 'registered', me.user_id is not null, 'team', team, 'owner', is_admin(),
      'avatar', (select avatar from profiles where id = me.user_id),
      'badge', case when team then 'team' when me.buys >= 3 then 'vip' when me.buys > 0 then 'customer' end));
end $$;

create or replace function lounge_rename(p_token text, p_name text) returns text language plpgsql security definer set search_path = public as $$
declare me lounge_players; n text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  me := lounge_me(p_token);
  if n !~ '^[A-Za-z0-9_ء-غف-ي٠-٩ ]{2,20}$' or n ~ '[0-9٠-٩]{8,}' then raise exception 'lounge_name'; end if;
  if not lounge_is_team(me.user_id) and lounge_norm(n) ~ '(bakt|بكت|admin|ادمن|اداره|support|الدعم|موظف|staff)' then raise exception 'lounge_name_reserved'; end if;
  begin update lounge_players set name = n where id = me.id;
  exception when unique_violation then raise exception 'lounge_name_taken'; end;
  return n;
end $$;

create or replace function lounge_send(p_token text, p_body text) returns void language plpgsql security definer set search_path = public as $$
declare me lounge_players; b text; k text; ip text := lounge_ip();
begin
  me := lounge_me(p_token);
  perform 1 from lounge_players where id = me.id for update; select * into me from lounge_players where id = me.id;
  -- نزيل الأحرف المخفية التي تُستخدم لتمرير الروابط
  b := btrim(regexp_replace(regexp_replace(coalesce(p_body, ''), '[\u200b\u200c\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff\u00ad]', '', 'g'), '\s+', ' ', 'g'));
  if char_length(b) < 1 or char_length(b) > 200 then raise exception 'lounge_length'; end if;
  k := translate(lower(replace(b, U&'\200D', '')), '٠١٢٣٤٥٦٧٨٩', '0123456789');
  if k ~ '[^\s@]+@[^\s@]+\.[a-z]' or regexp_replace(k, '[\s().+-]', '', 'g') ~ '[0-9]{8,}' 
    or exists (select 1 from regexp_matches(k, '([a-z0-9]{4,}(?:-[a-z0-9]{4,})+|[a-z0-9]{12,})', 'g') x where x[1] ~ '[0-9]' and x[1] ~ '[a-z]') then raise exception 'lounge_private'; end if;
  if k ~ '(://|www\.|[a-z0-9-]\.(com|net|org|sa|io|me|gg|co|shop|store|xyz|link|ly|app|dev|site|online|info|tv|gl|to|cc|ru|vip|club|pro|live)(\M|/))' then raise exception 'lounge_link'; end if;
  if me.last_msg_at > clock_timestamp() - interval '3 seconds' then raise exception 'lounge_slow'; end if;
  if me.last_body = b and me.last_msg_at > now() - interval '1 minute' then raise exception 'lounge_repeat'; end if;
  if ip is not null and (select count(*) from lounge_messages m join lounge_players p on p.id = m.player_id where p.ip_hash = ip and m.kind = 'chat' and m.created_at > now() - interval '1 minute') >= 40 then raise exception 'lounge_slow'; end if;
  update lounge_players set last_msg_at = clock_timestamp(), last_body = b, last_seen_at = clock_timestamp() where id = me.id;
  insert into lounge_messages (player_id, body) values (me.id, b);
  perform lounge_bump(me.id, 'msgs');
end $$;

create or replace function lounge_react(p_token text, p_message bigint, p_emoji text) returns void language plpgsql security definer set search_path = public as $$
declare me lounge_players;
begin
  me := lounge_me(p_token);
  if me.last_act_at > clock_timestamp() - interval '300 milliseconds' then raise exception 'lounge_slow'; end if;
  update lounge_players set last_act_at = clock_timestamp() where id = me.id;
  if not exists (select 1 from lounge_messages where id = p_message and not is_deleted) then return; end if;
  delete from lounge_reactions where message_id = p_message and player_id = me.id and emoji = p_emoji;
  if not found then insert into lounge_reactions values (p_message, me.id, p_emoji) on conflict do nothing; end if;
  update lounge_messages set rev = nextval('lounge_rev'), touched_at = clock_timestamp() where id = p_message;
end $$;

create or replace function lounge_answer(p_token text, p_round bigint, p_choice int default null, p_text text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me lounge_players; r lounge_rounds; t int; ok boolean; x int := 0; n int;
begin
  me := lounge_me(p_token);
  select * into r from lounge_rounds where id = p_round for update;
  if not found or r.ends_at <= clock_timestamp() then raise exception 'lounge_late'; end if;
  t := extract(epoch from clock_timestamp() - r.starts_at) * 1000;
  if r.kind = 'quiz' then
    if p_choice is null or p_choice not between 0 and 3 then raise exception 'lounge_bad'; end if;
    ok := p_choice = r.answer;
    insert into lounge_answers (round_id, player_id, choice, correct, ms) values (r.id, me.id, p_choice, ok, t) on conflict do nothing;
    get diagnostics n = row_count;
    if n = 0 then raise exception 'lounge_once'; end if;
    if ok then x := lounge_give(me.id, 'quiz', r.id::text, 10 + greatest(0, 5 - t / 2000), 150); perform lounge_bump(me.id, 'correct'); end if;
  else
    if btrim(lounge_norm(p_text)) <> lounge_norm(r.q) then return jsonb_build_object('ok', false); end if;
    if t < 60 * char_length(r.q) then raise exception 'lounge_fast'; end if;                      -- أسرع من كتابة بشرية
    insert into lounge_answers (round_id, player_id, correct, ms) values (r.id, me.id, true, t) on conflict do nothing;
    update lounge_rounds set ends_at = clock_timestamp() where id = r.id;                          -- أول صحيح ينهي الجولة
    x := lounge_give(me.id, 'type', r.id::text, 15, 150);
  end if;
  update lounge_answers set xp = x where round_id = r.id and player_id = me.id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function lounge_challenge(p_token text, p_game text) returns uuid language plpgsql security definer set search_path = public as $$
declare me lounge_players; i uuid;
begin
  me := lounge_me(p_token);
  perform 1 from lounge_players where id = me.id for update;
  if lounge_current(me.id) is not null then raise exception 'lounge_in_match'; end if;
  if (select count(*) from lounge_matches where p1 = me.id and created_at > now() - interval '1 minute') >= 4 then raise exception 'lounge_slow'; end if;
  insert into lounge_matches (game, p1, deadline) values (p_game, me.id, now() + interval '2 minutes') returning id into i;
  insert into lounge_messages (kind, player_id, match_id) values ('challenge', me.id, i);
  return i;
end $$;

create or replace function lounge_accept(p_token text, p_match uuid) returns void language plpgsql security definer set search_path = public as $$
declare me lounge_players; m lounge_matches; cur uuid;
begin
  me := lounge_me(p_token);
  perform 1 from lounge_players where id = me.id for update;
  cur := lounge_current(me.id);
  if cur = p_match then raise exception 'lounge_self'; end if;
  if cur is not null then
    -- تحديه المفتوح يُلغى إن قبل تحدي غيره
    update lounge_matches set status = 'cancelled' where id = cur and status = 'open' and p1 = me.id;
    if not found then raise exception 'lounge_in_match'; end if;
    perform lounge_touch_match(cur);
  end if;
  select * into m from lounge_matches where id = p_match for update;
  if m.id is null or m.status <> 'open' or m.deadline < now() then raise exception 'lounge_gone'; end if;
  update lounge_matches set p2 = me.id, status = 'playing', turn = 1 + floor(random() * 2)::int, deadline = now() + interval '25 seconds' where id = m.id;
  perform lounge_touch_match(m.id);
end $$;

create or replace function lounge_move(p_token text, p_match uuid, p_move int) returns void language plpgsql security definer set search_path = public as $$
declare me lounge_players; m lounge_matches; side int; c text; b text; l int[]; w int;
begin
  me := lounge_me(p_token);
  perform lounge_tick(p_match);
  select * into m from lounge_matches where id = p_match for update;
  if m.id is null or me.id not in (m.p1, coalesce(m.p2, m.p1)) or m.status <> 'playing' then raise exception 'lounge_gone'; end if;
  side := case when m.p1 = me.id then 1 else 2 end;
  if m.game = 'xo' then
    if m.turn <> side then raise exception 'lounge_turn'; end if;
    if p_move is null or p_move not between 0 and 8 or substr(m.board, p_move + 1, 1) <> '.' then raise exception 'lounge_bad'; end if;
    c := case side when 1 then 'x' else 'o' end;
    b := overlay(m.board placing c from p_move + 1 for 1);
    update lounge_matches set board = b, turn = 3 - side, deadline = now() + interval '25 seconds' where id = m.id;
    foreach l slice 1 in array array[[1,2,3],[4,5,6],[7,8,9],[1,4,7],[2,5,8],[3,6,9],[1,5,9],[3,5,7]] loop
      if substr(b, l[1], 1) = c and substr(b, l[2], 1) = c and substr(b, l[3], 1) = c then perform lounge_finish(m.id, side); return; end if;
    end loop;
    if position('.' in b) = 0 then perform lounge_finish(m.id, 0); end if;
  else
    if p_move is null or p_move not between 0 and 2 then raise exception 'lounge_bad'; end if;               -- 0 حجر، 1 ورقة، 2 مقص
    if (case side when 1 then m.m1 else m.m2 end) is not null then raise exception 'lounge_once'; end if;
    if side = 1 then m.m1 := p_move; else m.m2 := p_move; end if;
    if m.m1 is null or m.m2 is null then update lounge_matches set m1 = m.m1, m2 = m.m2 where id = m.id; return; end if;
    w := case (m.m1 - m.m2 + 3) % 3 when 0 then 0 when 1 then 1 else 2 end;
    update lounge_matches set last = jsonb_build_array(m.m1, m.m2), m1 = null, m2 = null, rounds = m.rounds + 1,
      s1 = m.s1 + (w = 1)::int, s2 = m.s2 + (w = 2)::int, deadline = now() + interval '25 seconds' where id = m.id returning * into m;
    if m.s1 = 2 then perform lounge_finish(m.id, 1); elsif m.s2 = 2 then perform lounge_finish(m.id, 2);
    elsif m.rounds >= 9 then perform lounge_finish(m.id, case when m.s1 > m.s2 then 1 when m.s2 > m.s1 then 2 else 0 end); end if;
  end if;
end $$;

create or replace function lounge_leave(p_token text, p_match uuid) returns void language plpgsql security definer set search_path = public as $$
declare me lounge_players; m lounge_matches;
begin
  me := lounge_me(p_token);
  select * into m from lounge_matches where id = p_match for update;
  if m.id is null or me.id not in (m.p1, coalesce(m.p2, m.p1)) then return; end if;
  if m.status = 'open' then update lounge_matches set status = 'cancelled' where id = m.id; perform lounge_touch_match(m.id);
  elsif m.status = 'playing' then perform lounge_finish(m.id, case when m.p1 = me.id then 2 else 1 end); end if;
end $$;

-- إشراف المالك من داخل الشات: حذف رسالة، أو حظر كاتبها مع كل رسائله
create or replace function lounge_moderate(p_message bigint, p_ban boolean default false) returns void language plpgsql security definer set search_path = public as $$
declare pid uuid;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  select player_id into pid from lounge_messages where id = p_message;
  if p_ban and pid is not null then
    if exists (select 1 from lounge_players p where p.id = pid and lounge_is_team(p.user_id)) then raise exception 'forbidden'; end if;
    update lounge_players set is_banned = true where id = pid;
    update lounge_messages set is_deleted = true, body = '', rev = nextval('lounge_rev'), touched_at = clock_timestamp() where player_id = pid and not is_deleted;
  else
    update lounge_messages set is_deleted = true, body = '', rev = nextval('lounge_rev'), touched_at = clock_timestamp() where id = p_message;
  end if;
end $$;

-- ---------- الطلبات الحقيقية: إشعار بالمنتج فقط + نقاط المشتري ----------
create or replace function lounge_order_event() returns trigger language plpgsql security definer set search_path = public as $$
declare pid uuid; t text; lbl text;
begin
  begin                                                               -- أي خطأ هنا لا يوقف الدفع ولا التسليم
    if new.payment_status = 'paid' and new.fulfillment_status = 'fulfilled' and old.fulfillment_status <> 'fulfilled' then
      select product_type::text into t from products where id = new.product_id;
      lbl := case t when 'code' then 'كود' when 'account' then 'حساب' when 'subscription' then 'اشتراك' when 'key' then 'مفتاح' end;
      insert into lounge_messages (kind, body) values ('order', '⚡ تم تسليم ' || case when lbl is null or position(lbl in new.product_name) > 0 then '' else lbl || ' ' end || new.product_name || ' الآن');
    end if;
    select id into pid from lounge_players where user_id = new.user_id;
    if pid is not null then perform lounge_orders(pid, new.user_id); end if;
  exception when others then raise warning 'lounge_order_event: %', sqlerrm; end;
  return null;
end $$;
drop trigger if exists t_lounge_order on orders;
create trigger t_lounge_order after update of payment_status, fulfillment_status on orders for each row
  when (old.payment_status is distinct from new.payment_status or old.fulfillment_status is distinct from new.fulfillment_status) execute function lounge_order_event();

-- ---------- الإدارة (السيرفر فقط) ----------
create or replace function lounge_winners(p_week date)
returns table (rank bigint, user_id uuid, name text, full_name text, email text, xp bigint, code text, percent int)
language sql stable security definer set search_path = public as $$
  -- أسبوع صُرفت جوائزه: الفائزون كما سُجّلوا وقتها
  select z.rank::bigint, z.user_id, coalesce(l.name, '—'), p.full_name, u.email::text, z.xp::bigint, c.code, c.percent
  from lounge_prizes z join coupons c on c.id = z.coupon_id join profiles p on p.id = z.user_id join auth.users u on u.id = z.user_id left join lounge_players l on l.user_id = z.user_id
  where z.week = p_week
  union all
  select t.rank, t.user_id, t.name, p.full_name, u.email::text, t.xp, null, null
  from lounge_top(p_week, 3) t join profiles p on p.id = t.user_id join auth.users u on u.id = t.user_id
  where not exists (select 1 from lounge_prizes where week = p_week) order by 1 $$;

create or replace function lounge_award(p_week date, p_actor uuid) returns int language plpgsql security definer set search_path = public as $$
declare w record; cid uuid; n int := 0; first text;
begin
  if p_week <> lounge_week(lounge_week_at(p_week)) or p_week >= lounge_week() then raise exception 'week_open'; end if;
  perform pg_advisory_xact_lock(hashtext('lounge_award'));
  if exists (select 1 from lounge_prizes where week = p_week) then raise exception 'already_awarded'; end if;
  for w in select * from lounge_top(p_week, 3) loop
    insert into coupons (code, percent, expires_at, max_uses, once_per_customer, user_id, created_by)
    values ('WIN-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)), case w.rank when 1 then 15 else 5 end, now() + interval '7 days', 1, true, w.user_id, p_actor) returning id into cid;
    insert into lounge_prizes (week, rank, user_id, coupon_id, xp) values (p_week, w.rank, w.user_id, cid, w.xp);
    if w.rank = 1 then first := w.name; end if; n := n + 1;
  end loop;
  if n > 0 then insert into lounge_messages (kind, body) values ('prize', '🏆 بطل الأسبوع: ' || first || '، مبروك الخصم 15%'); end if;
  return n;
end $$;

-- ---------- الأسئلة (الخيار الأول هو الصحيح، والترتيب يُخلط في كل جولة) ----------
insert into lounge_questions (q, options) values
('وش اسم بطل أنمي ون بيس؟', array['لوفي','زورو','سانجي','إيس']),
('كم عدد كرات التنين في دراغون بول؟', array['7','5','9','12']),
('وش اسم الوحش المختوم داخل ناروتو؟', array['كوراما','شوكاكو','غيوكي','ماتاتابي']),
('مين مؤلف مانجا ون بيس؟', array['إييتشيرو أودا','ماساشي كيشيموتو','أكيرا تورياما','تايت كوبو']),
('مين مؤلف مانجا ناروتو؟', array['ماساشي كيشيموتو','إييتشيرو أودا','يوشيهيرو توغاشي','هاجيمي إيساياما']),
('مين مؤلف مانجا هجوم العمالقة؟', array['هاجيمي إيساياما','تايت كوبو','أكيرا تورياما','غيغي أكوتامي']),
('وش اسم الشينيغامي اللي رمى مذكرة الموت على الأرض؟', array['ريوك','ريم','غيلوس','سيدو']),
('في أنمي مذكرة الموت، مين المحقق اللي يطارد كيرا؟', array['إل','كونان','لايت','ميسا']),
('وش اسم أخت تانجيرو في قاتل الشياطين؟', array['نيزوكو','شينوبو','ميتسوري','كاناو']),
('مين بطل أنمي بليتش؟', array['إيتشيغو','رينجي','أوريو','بياكويا']),
('من أي أنمي شخصية إيرين ييغر؟', array['هجوم العمالقة','بليتش','ناروتو','بلاك كلوفر']),
('وش اسم معلم الفريق السابع في ناروتو؟', array['كاكاشي','جيرايا','إيروكا','آسوما']),
('في هنتر × هنتر، مين صديق غون المقرّب من عائلة القتلة؟', array['كيلوا','كورابيكا','ليوريو','هيسوكا']),
('وش اسم معلم يوجي اللي يغطي عيونه في جوجوتسو كايسن؟', array['ساتورو غوجو','نانامي','توجي','سوكونا']),
('مين ملك اللعنات في جوجوتسو كايسن؟', array['سوكونا','ماهيتو','جوغو','غيتو']),
('وش الاسم الحقيقي للمحقق كونان؟', array['سينشي كودو','هيجي هاتوري','كايتو كوروبا','كوغورو موري']),
('كم سيف يستخدم زورو في أسلوبه المشهور؟', array['3','1','2','4']),
('وش اسم سفينة طاقم قبعة القش الأولى؟', array['غوينغ ماري','ثاوزند ساني','موبي ديك','أورو جاكسون']),
('في بطل الخارقين، مين أعطى ديكو قوته؟', array['أول مايت','إنديفور','إيرايزر هيد','هوكس']),
('وش اسم الأنمي عن دفتر من يُكتب اسمه فيه يموت؟', array['مذكرة الموت','طوكيو غول','باراسايت','كود غياس']),
('في فل ميتال ألكيمست، وش اسم أخو إدوارد؟', array['ألفونس','روي','هيوز','سكار']),
('من هو صاحب ضربة كاميهاميها الأصلي؟', array['المعلم روشي','فيجيتا','بيكولو','فريزا']),
('وش لون شعر غوكو لما يصير سوبر ساين لأول مرة؟', array['ذهبي','أزرق','أحمر','أبيض']),
('وش اسم استوديو أفلام توتورو والمخطوفة؟', array['جيبلي','مادهاوس','بونز','توي']),
('مين مخرج فيلم الأنمي المخطوفة؟', array['هاياو ميازاكي','ماكوتو شينكاي','ساتوشي كون','مامورو هوسودا']),
('أي شركة تطوّر أجهزة إكس بوكس؟', array['مايكروسوفت','سوني','نينتندو','سيغا']),
('أي شركة تطوّر أجهزة بلايستيشن؟', array['سوني','مايكروسوفت','نينتندو','أتاري']),
('وش مهنة ماريو الأساسية في ألعابه؟', array['سبّاك','طبّاخ','مزارع','شرطي']),
('وش اسم أخو ماريو؟', array['لويجي','واريو','يوشي','تود']),
('وش اسم بطل سلسلة هيلو؟', array['ماستر تشيف','ماركوس فينكس','كراتوس','سام فيشر']),
('وش اسم بطل سلسلة God of War؟', array['كراتوس','دانتي','ريو','آرثر']),
('وش اسم بطل Red Dead Redemption 2؟', array['آرثر مورغان','جون سنو','ناثان دريك','جويل']),
('وش اسم البطل في سلسلة The Legend of Zelda؟', array['لينك','زيلدا','غانون','إيبونا']),
('أي لعبة فيها وحش أخضر ينفجر اسمه كريبر؟', array['ماينكرافت','تيراريا','روبلوكس','فورتنايت']),
('كم لاعب يبدأ المباراة في باتل رويال فورتنايت العادي؟', array['100','50','60','150']),
('مدينة لوس سانتوس من أي لعبة؟', array['GTA V','Watch Dogs','Mafia','Saints Row']),
('أي شركة طوّرت لعبة Elden Ring؟', array['فروم سوفتوير','كابكوم','يوبيسوفت','بيثيسدا']),
('أي شركة طوّرت The Witcher 3؟', array['سي دي بروجكت ريد','روكستار','بيثيسدا','بايوير']),
('وش اسم بطل The Witcher 3؟', array['غيرالت','فيسمير','لامبرت','إيميير']),
('أي لعبة بطلها رجال ونساء ملثمون بشفرة مخفية؟', array['Assassin''s Creed','Hitman','Splinter Cell','Dishonored']),
('كم لاعب في كل فريق بمباراة روكيت ليغ الرسمية؟', array['3','4','5','2']),
('كم لاعب في كل فريق بمباراة ليغ أوف ليجندز العادية؟', array['5','4','6','3']),
('كم لاعب في كل فريق بمباراة فالورانت العادية؟', array['5','4','6','3']),
('وش لون القنفذ سونيك؟', array['أزرق','أحمر','أخضر','أصفر']),
('بيكاتشو من أي نوع في بوكيمون؟', array['كهربائي','ناري','مائي','عشبي']),
('وش اسم الشرير اللي يخطف الأميرة بيتش؟', array['باوزر','واريو','غانون','كينغ بو']),
('أي سلسلة ألعاب سباقات من مايكروسوفت؟', array['Forza','Gran Turismo','Need for Speed','F1']),
('في أي سلسلة نلقى شركة Umbrella؟', array['Resident Evil','Silent Hill','Dead Space','Outlast']),
('وش اسم معلم الكيمياء في مسلسل Breaking Bad؟', array['والتر وايت','جيسي بينكمان','سول غودمان','هانك شريدر']),
('وش لون القطعة اللي ياخذها الشخص ليكتشف الحقيقة في فيلم ماتريكس؟', array['أحمر','أزرق','أخضر','أصفر']),
('وش اسم مدينة باتمان؟', array['غوثام','متروبوليس','ستار سيتي','سنترال سيتي']),
('وش معدن درع كابتن أمريكا في أفلام مارفل؟', array['فيبرانيوم','أدامانتيوم','تيتانيوم','فولاذ']),
('كم حجر إنفينيتي في أفلام مارفل؟', array['6','5','7','4']),
('مين الشخصية اللي جمعت أحجار الإنفينيتي وفرقعت أصابعها أول مرة؟', array['ثانوس','لوكي','ألترون','هيلا']),
('كم كوكب في المجموعة الشمسية؟', array['8','9','7','10']),
('كم خانة في لوحة الشطرنج؟', array['64','81','49','100']),
('كم لاعب في فريق كرة القدم داخل الملعب؟', array['11','10','9','12']),
('أي بلد فاز بكأس العالم 2022؟', array['الأرجنتين','فرنسا','البرازيل','كرواتيا']),
('أي منتخب فاز عليه السعودية 2-1 في كأس العالم 2022؟', array['الأرجنتين','بولندا','المكسيك','ألمانيا']),
('كم بت في البايت الواحد؟', array['8','4','16','10'])
on conflict (q) do nothing;

-- ---------- الصلاحيات ----------
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'lounge\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
grant execute on function lounge_pulse(bigint), lounge_sync(text, bigint, text, uuid), lounge_rename(text, text), lounge_send(text, text), lounge_react(text, bigint, text),
  lounge_answer(text, bigint, int, text), lounge_challenge(text, text), lounge_accept(text, uuid), lounge_move(text, uuid, int), lounge_leave(text, uuid) to anon, authenticated;
grant execute on function lounge_moderate(bigint, boolean) to authenticated;
notify pgrst, 'reload schema';
