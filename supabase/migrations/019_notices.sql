-- ============ الإشعارات (الجرس والجوال) + الرد في الشات + تحدي شخص محدد + 4 ألعاب ============
-- يعتمد على 018. آمن لإعادة التشغيل. المتصفح يستدعي notices_* و push_save/push_drop فقط، والجداول بلا صلاحية مباشرة.

-- ---------- الجداول ----------
create table if not exists notices (
  id bigint generated always as identity primary key,
  user_id uuid references profiles(id) on delete cascade,              -- المسجّل
  player_id uuid references lounge_players(id) on delete cascade,      -- أو زائر الاستراحة
  kind text not null check (kind in ('order', 'stock', 'review', 'customer', 'prize', 'reply', 'challenge', 'match')),
  title text not null, body text not null default '', url text not null,
  key text,                                                            -- يمنع تكرار نفس الحدث
  message_id bigint references lounge_messages(id) on delete cascade,
  read_at timestamptz, pushed_at timestamptz,
  created_at timestamptz not null default now(),
  check ((user_id is null) <> (player_id is null))
);
create unique index if not exists notices_key_idx on notices (user_id, key) where key is not null;
create index if not exists notices_user_idx on notices (user_id, id desc);
create index if not exists notices_player_idx on notices (player_id, id desc) where player_id is not null;
create index if not exists notices_push_idx on notices (id) where pushed_at is null;
create index if not exists notices_message_idx on notices (message_id) where message_id is not null;

create table if not exists push_subs (
  endpoint text primary key check (char_length(endpoint) <= 1000),
  user_id uuid references profiles(id) on delete cascade, player_id uuid references lounge_players(id) on delete cascade,
  p256dh text not null, auth text not null,
  created_at timestamptz not null default now(),
  check ((user_id is null) <> (player_id is null))
);
create index if not exists push_subs_user_idx on push_subs (user_id);
create index if not exists push_subs_player_idx on push_subs (player_id);
-- مفتاحا توقيع إشعارات الجوال: ينشئهما السيرفر أول مرة. يقرؤهما service_role فقط
create table if not exists push_keys (one boolean primary key default true check (one), public_key text not null, private_jwk jsonb not null);

do $$ declare t text; begin
  foreach t in array array['notices', 'push_subs', 'push_keys'] loop
    execute format('alter table %s enable row level security', t);
    execute format('revoke all on %s from public, anon, authenticated', t);
    execute format('grant all on %s to service_role', t);
  end loop;
end $$;

alter table lounge_messages add column if not exists reply_to bigint references lounge_messages(id) on delete set null;
create index if not exists lounge_messages_reply_idx on lounge_messages (reply_to) where reply_to is not null;
alter table lounge_matches add column if not exists target uuid references lounge_players(id) on delete cascade, add column if not exists state jsonb not null default '{}';
create index if not exists lounge_matches_open_idx on lounge_matches (deadline) where status = 'open';
alter table lounge_matches drop constraint if exists lounge_matches_game_check;
alter table lounge_matches add constraint lounge_matches_game_check check (game in ('xo', 'rps', 'c4', 'mem', 'math', 'box'));

-- ---------- إنشاء الإشعار ----------
create or replace function notice_owners(p_kind text, p_title text, p_body text, p_url text, p_key text default null) returns void language sql security definer set search_path = public as $$
  insert into notices (user_id, kind, title, body, url, key) select id, p_kind, p_title, left(p_body, 200), p_url, p_key from profiles where role = 'admin' on conflict do nothing $$;

-- للاعب في الاستراحة: مسجّلًا كان أو زائرًا. بحد 30 في الساعة ضد الإزعاج
create or replace function notice_player(p_player uuid, p_kind text, p_title text, p_body text, p_message bigint) returns void language plpgsql security definer set search_path = public as $$
declare u uuid; g uuid;
begin
  select user_id, case when user_id is null then id end into u, g from lounge_players where id = p_player and not is_banned;
  if not found or (select count(*) from notices where user_id is not distinct from u and player_id is not distinct from g and kind in ('reply', 'challenge', 'match') and created_at > now() - interval '1 hour') >= 30 then return; end if;
  insert into notices (user_id, player_id, kind, title, body, url, message_id) values (u, g, p_kind, p_title, left(p_body, 120), '/?lounge=1', p_message);
end $$;

-- تذكير المالك بجوائز الأسبوع المنتهي، مرة واحدة
create or replace function notice_week() returns void language plpgsql security definer set search_path = public as $$
declare w date := lounge_week() - 7; k text := 'week:' || w;
begin
  if exists (select 1 from notices where key = k) or exists (select 1 from lounge_prizes where week = w) or not exists (select 1 from lounge_top(w, 1)) then return; end if;
  perform notice_owners('prize', 'فائزو الأسبوع ينتظرون جوائزهم', 'راجع الأسماء واصرف الجوائز', '/admin/lounge', k);
end $$;

-- الطلبات: يعمل في آخر المعاملة، فيرى الحالة النهائية (دُفع وسُلّم معًا = إشعار واحد)
create or replace function notice_order() returns trigger language plpgsql security definer set search_path = public as $$
declare o orders; amt text;
begin
  begin                                                                 -- أي خطأ هنا لا يوقف الدفع ولا التسليم
    select * into o from orders where id = new.id;
    if o.id is null then return null; end if;
    amt := o.product_name || '، ' || to_char(o.total_halalas / 100.0, 'FM999999990.00') || ' ر.س';
    if o.payment_status = 'paid' then
      if old.payment_status <> 'paid' then
        perform notice_owners('order', case o.fulfillment_status when 'fulfilled' then 'طلب جديد مدفوع' when 'failed' then 'طلب مدفوع تعذّر تسليمه' else 'طلب مدفوع ينتظر كود' end, amt, '/admin/orders/' || o.id, 'new:' || o.id);
      elsif o.fulfillment_status = 'failed' and not exists (select 1 from notices where key = 'new:' || o.id and created_at = now()) then      -- ليس في نفس لحظة الدفع
        perform notice_owners('order', 'طلب مدفوع تعذّر تسليمه', amt, '/admin/orders/' || o.id, 'failed:' || o.id);
      end if;
      insert into notices (user_id, kind, title, body, url, key) values (o.user_id, 'order',
        case when o.fulfillment_status = 'fulfilled' then 'طلبك جاهز' else 'استلمنا دفعتك' end,
        o.product_name || case when o.fulfillment_status = 'fulfilled' then '، تلقاه في منتجاتي' else '، ونجهّز طلبك الآن' end,
        case when o.fulfillment_status = 'fulfilled' then '/account/products' else '/orders/' || o.id end,
        case when o.fulfillment_status = 'fulfilled' then 'done:' else 'paid:' end || o.id) on conflict do nothing;
    elsif o.payment_status = 'refunded' then
      insert into notices (user_id, kind, title, body, url, key) values (o.user_id, 'order', 'رجّعنا لك مبلغ طلبك', o.product_name || '، قد يتأخر ظهوره أيامًا حسب البنك', '/orders/' || o.id, 'refund:' || o.id) on conflict do nothing;
    end if;
  exception when others then raise warning 'notice_order: %', sqlerrm; end;
  return null;
end $$;
drop trigger if exists t_notice_order on orders;
create constraint trigger t_notice_order after update of payment_status, fulfillment_status on orders deferrable initially deferred for each row
  when (old.payment_status is distinct from new.payment_status or old.fulfillment_status is distinct from new.fulfillment_status) execute function notice_order();

-- المخزون: عند عبور حد التنبيه أو النفاد بسبب بيع
create or replace function notice_stock() returns trigger language plpgsql security definer set search_path = public as $$
declare r record; amount int;
begin
  begin
    for r in select n.product_id, count(*)::int sold from new_rows n join old_rows o on o.id = n.id where o.status = 'available' and n.status = 'sold' group by 1 loop
      select count(*) into amount from inventory_items where product_id = r.product_id and status = 'available';
      insert into notices (user_id, kind, title, body, url)
      select a.id, 'stock', case amount when 0 then 'نفد المخزون' else 'المخزون قرّب يخلص' end, p.name || case amount when 0 then '' else '، باقي ' || amount end, '/admin/inventory/' || p.id
      from products p cross join profiles a where p.id = r.product_id and p.deleted_at is null and not p.sales_paused and a.role = 'admin'
        and (amount = 0 or (amount <= p.low_stock_threshold and amount + r.sold > p.low_stock_threshold));
    end loop;
  exception when others then raise warning 'notice_stock: %', sqlerrm; end;
  return null;
end $$;
drop trigger if exists t_notice_stock on inventory_items;
create trigger t_notice_stock after update on inventory_items referencing new table as new_rows old table as old_rows for each statement execute function notice_stock();

create or replace function notice_review() returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin perform notice_owners('review', 'تقييم جديد: ' || new.rating || ' من 5', (select name from products where id = new.product_id) || coalesce('، ' || new.comment, ''), '/admin/reviews', 'review:' || new.id);
  exception when others then raise warning 'notice_review: %', sqlerrm; end;
  return null;
end $$;
drop trigger if exists t_notice_review on product_reviews;
create trigger t_notice_review after insert on product_reviews for each row execute function notice_review();

-- عميل جديد: بعد تأكيد بريده، حتى لا تصلك التسجيلات الوهمية
create or replace function notice_customer() returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    if new.email_confirmed_at is not null then
      perform notice_owners('customer', 'عميل جديد سجّل', coalesce(nullif(left(new.raw_user_meta_data->>'full_name', 60), ''), 'بدون اسم'), '/admin/customers/' || new.id, 'user:' || new.id);
    end if;
  exception when others then raise warning 'notice_customer: %', sqlerrm; end;
  return null;
end $$;
drop trigger if exists t_notice_customer_new on auth.users;
create trigger t_notice_customer_new after insert on auth.users for each row execute function notice_customer();
drop trigger if exists t_notice_customer_ok on auth.users;
create trigger t_notice_customer_ok after update of email_confirmed_at on auth.users for each row when (old.email_confirmed_at is null and new.email_confirmed_at is not null) execute function notice_customer();

create or replace function notice_prize() returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin insert into notices (user_id, kind, title, body, url, key) select new.user_id, 'prize', 'فزت بالمركز ' || case new.rank when 1 then 'الأول' when 2 then 'الثاني' else 'الثالث' end, 'لك خصم ' || c.percent || '%، كودك في تبويب الصدارة', '/?lounge=board', 'prize:' || new.week
    from coupons c where c.id = new.coupon_id on conflict do nothing;
  exception when others then raise warning 'notice_prize: %', sqlerrm; end;
  return null;
end $$;
drop trigger if exists t_notice_prize on lounge_prizes;
create trigger t_notice_prize after insert on lounge_prizes for each row execute function notice_prize();

-- ---------- ما يستدعيه المتصفح ----------
create or replace function notice_guest(p_token text) returns uuid language sql stable security definer set search_path = public as $$
  select id from lounge_players where auth.uid() is null and token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') $$;

-- new = للتنبيه المنبثق، items = القائمة عند فتح الجرس، flush = فيه إشعار جوال ينتظر الإرسال
create or replace function notices_sync(p_token text default null, p_after bigint default 0, p_list boolean default false) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); g uuid := notice_guest(p_token);
begin
  if u is null and g is null then return jsonb_build_object('unread', 0, 'last', 0, 'new', '[]'::jsonb, 'items', '[]'::jsonb, 'flush', false); end if;
  if u is not null and is_admin() then perform notice_week(); end if;
  if random() < 0.005 then delete from notices where created_at < now() - interval '30 days'; end if;
  return (with mine as materialized (select id, kind, title, body, url, read_at is not null as read, (extract(epoch from created_at) * 1000)::bigint as at from notices
      where (u is not null and user_id = u) or (u is null and player_id = g) order by id desc limit 40)
    select jsonb_build_object('unread', (select count(*) from mine where not read), 'last', coalesce((select max(id) from mine), 0),
      'new', coalesce((select jsonb_agg(to_jsonb(t) order by t.id) from (select * from mine where not read and id > p_after and at > (extract(epoch from now()) - 600) * 1000 order by id desc limit 3) t), '[]'),
      'items', case when p_list then coalesce((select jsonb_agg(to_jsonb(m) order by m.id desc) from mine m), '[]') else '[]' end,
      'flush', exists (select 1 from notices n where n.pushed_at is null and n.created_at between now() - interval '1 hour' and now() - interval '5 seconds')));
end $$;

create or replace function notices_read(p_token text default null, p_upto bigint default 0) returns void language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); g uuid := notice_guest(p_token);
begin
  update notices set read_at = now() where read_at is null and id <= p_upto and ((u is not null and user_id = u) or (u is null and player_id = g));
end $$;

-- اشتراك الجهاز يتبع من يستخدمه الآن. نقبل خدمات الإشعارات المعروفة فقط (السيرفر يرسل لهذا العنوان)، وآخر 5 أجهزة
create or replace function push_save(p_endpoint text, p_p256dh text, p_auth text, p_token text default null) returns boolean language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); g uuid := notice_guest(p_token);
begin
  if u is null and g is null then delete from push_subs where endpoint = p_endpoint; return false; end if;    -- سجّل خروجه: الجهاز لا يستقبل إشعاراته
  if p_endpoint !~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/[^\s]+$' or p_p256dh !~ '^[A-Za-z0-9_-]{87}$' or p_auth !~ '^[A-Za-z0-9_-]{22}$' then raise exception 'push_bad'; end if;
  insert into push_subs (endpoint, user_id, player_id, p256dh, auth) values (p_endpoint, u, g, p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, player_id = excluded.player_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  delete from push_subs where endpoint in (select endpoint from push_subs where (u is not null and user_id = u) or (u is null and player_id = g) order by created_at desc offset 5);
  return true;
end $$;
create or replace function push_drop(p_endpoint text) returns void language sql security definer set search_path = public as $$ delete from push_subs where endpoint = p_endpoint $$;

-- السيرفر: يحجز ما لم يُرسل (كل إشعار مرة). من هو داخل الاستراحة الآن يشوفها قدامه، فننتظر حتى يخرج
create or replace function push_claim() returns table (id bigint, kind text, title text, body text, url text, endpoint text, p256dh text, auth text) language sql security definer set search_path = public as $$
  with c as (update notices n set pushed_at = now() where n.id in (
      select x.id from notices x where x.pushed_at is null and (x.read_at is not null or x.created_at < now() - interval '1 hour' or x.kind not in ('reply', 'challenge', 'match')
        or not exists (select 1 from lounge_players p where (p.id = x.player_id or p.user_id = x.user_id) and p.last_seen_at > now() - interval '20 seconds'))
      order by x.id limit 8 for update skip locked) returning n.*)
  select c.id, c.kind, c.title, c.body, c.url, s.endpoint, s.p256dh, s.auth from c join push_subs s on s.user_id = c.user_id or s.player_id = c.player_id
  where c.read_at is null and c.created_at > now() - interval '1 hour' order by c.id $$;

-- ---------- الألعاب ----------
-- توزيع اللعبة عند بدايتها: أوراق الذاكرة، أو مسائل الحساب (نفسها للاثنين) مع عد تنازلي 4 ثوانٍ
create or replace function lounge_deal(p_game text) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare qs jsonb := '[]'; a int; b int;
begin
  if p_game = 'mem' then return jsonb_build_object('deck', (select string_agg(x, '' order by random()) from unnest(string_to_array('a,b,c,d,e,f,g,h,a,b,c,d,e,f,g,h', ',')) x)); end if;
  if p_game <> 'math' then return '{}'; end if;
  for i in 1..5 loop
    if i % 3 = 1 then a := 12 + floor(random() * 60); b := 11 + floor(random() * 38); qs := qs || jsonb_build_array(jsonb_build_array(a || ' + ' || b, a + b));
    elsif i % 3 = 2 then a := 3 + floor(random() * 7); b := 3 + floor(random() * 7); qs := qs || jsonb_build_array(jsonb_build_array(a || ' × ' || b, a * b));
    else a := 40 + floor(random() * 59); b := 11 + floor(random() * 28); qs := qs || jsonb_build_array(jsonb_build_array(a || ' - ' || b, a - b)); end if;
  end loop;
  return jsonb_build_object('qs', qs, 'start', extract(epoch from now()) + 4);
end $$;

-- هل القرص في الخانة p_at أكمل أربعة متتالية؟
create or replace function lounge_four(p_board text, p_at int) returns boolean language plpgsql immutable as $$
declare c text := substr(p_board, p_at + 1, 1); r int; k int; n int; d int[]; s int;
begin
  foreach d slice 1 in array array[[0,1],[1,0],[1,1],[1,-1]] loop
    n := 1;
    foreach s in array array[1, -1] loop
      r := p_at / 7 + s * d[1]; k := p_at % 7 + s * d[2];
      while r between 0 and 5 and k between 0 and 6 and substr(p_board, r * 7 + k + 1, 1) = c loop n := n + 1; r := r + s * d[1]; k := k + s * d[2]; end loop;
    end loop;
    if n >= 4 then return true; end if;
  end loop;
  return false;
end $$;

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
    win := case m.game when 'xo' then 30 when 'c4' then 30 when 'box' then 30 when 'mem' then 25 else 20 end;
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

create or replace function lounge_tick(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare m lounge_matches;
begin
  select * into m from lounge_matches where id = p_id and status in ('open', 'playing') and deadline < now() for update skip locked;
  if not found then return; end if;
  if m.status = 'open' or (m.game = 'rps' and m.m1 is null and m.m2 is null) or (m.game = 'math' and m.s1 + m.s2 = 0) then
    update lounge_matches set status = 'cancelled' where id = m.id; perform lounge_touch_match(m.id);
  elsif m.game = 'math' then perform lounge_finish(m.id, case when m.s1 > m.s2 then 1 when m.s2 > m.s1 then 2 else 0 end);
  elsif m.game <> 'rps' then perform lounge_finish(m.id, 3 - m.turn);
  else perform lounge_finish(m.id, case when m.m1 is not null then 1 else 2 end); end if;
end $$;

create or replace function lounge_match_json(p_id uuid, p_player uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', m.id, 'game', m.game, 'status', m.status, 'side', s.side, 'opp', o.name, 'opp_avatar', op.avatar,
    'left', greatest(0, extract(epoch from m.deadline - now()) * 1000)::int,
    'board', m.board, 'mine', m.turn = s.side,
    'my_score', case s.side when 1 then m.s1 else m.s2 end, 'opp_score', case s.side when 1 then m.s2 else m.s1 end, 'rounds', m.rounds,
    'my_pick', case s.side when 1 then m.m1 else m.m2 end, 'opp_ready', (case s.side when 1 then m.m2 else m.m1 end) is not null,   -- لا نكشف اختياره
    'last', case when m.last is not null then jsonb_build_array(m.last->(s.side - 1), m.last->(2 - s.side)) end,
    'result', case when m.status = 'done' then case m.winner when 0 then 'draw' when s.side then 'win' else 'lose' end end,
    'xp', case s.side when 1 then m.xp1 else m.xp2 end,
    'to', (select name from lounge_players where id = m.target))
    -- الذاكرة: نرسل وجه الكرت المكشوف فقط. الحساب: السؤال الحالي بلا إجابته وبعد العد التنازلي
    || case m.game when 'mem' then jsonb_build_object('cards', (select jsonb_agg(case when m.status <> 'open' and (substr(m.board, i + 1, 1) <> '.' or i = m.m1
           or (m.state->'show' @> to_jsonb(i) and (m.state->>'until')::numeric > extract(epoch from now()))) then ascii(substr(m.state->>'deck', i + 1, 1)) - 97 end order by i) from generate_series(0, 15) i))
      when 'math' then jsonb_build_object('starts', greatest(0, ((m.state->>'start')::numeric - extract(epoch from now())) * 1000)::int,
           'q', case when m.status = 'playing' and (m.state->>'start')::numeric <= extract(epoch from now()) then m.state->'qs'->(case s.side when 1 then m.s1 else m.s2 end)->>0 end,
           'wrong', coalesce((m.state->>('w' || s.side))::int, 0))
      else '{}' end
  from lounge_matches m cross join lateral (select case when m.p1 = p_player then 1 else 2 end as side) s
  left join lounge_players o on o.id = case s.side when 1 then m.p2 else m.p1 end left join profiles op on op.id = o.user_id
  where m.id = p_id and p_player in (m.p1, m.p2) $$;

create or replace function lounge_sync(p_token text, p_after bigint default 0, p_view text default 'chat', p_match uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me lounge_players; msgs jsonb; ex jsonb := '{}'; r bigint; d lounge_days; cur uuid; i uuid; team boolean; wk date := lounge_week();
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
  for i in select id from lounge_matches where status = 'open' and deadline < now() limit 5 loop perform lounge_tick(i); end loop;   -- تحديات غادر أصحابها
  cur := lounge_current(me.id);
  if p_view in ('chat', 'games') then                                  -- يشوفها قدامه الآن
    update notices set read_at = now() where read_at is null and user_id is not distinct from me.user_id and player_id is not distinct from (case when me.user_id is null then me.id end)
      and kind = any(case p_view when 'chat' then array['reply', 'challenge', 'match'] else array['challenge', 'match'] end);
  end if;
  if random() < 0.02 then perform notice_week(); end if;
  team := lounge_is_team(me.user_id);
  -- المتغيّر منذ آخر رقم، ومعه آخر ثوانٍ احتياطًا لمعاملات انتهت بغير ترتيبها
  select max(t.rev), jsonb_agg(case when t.is_deleted then jsonb_build_object('id', t.id, 'del', true) else jsonb_build_object(
      'id', t.id, 'kind', t.kind, 'body', t.body, 'at', (extract(epoch from t.created_at) * 1000)::bigint, 'by', t.player_id, 'name', p.name, 'xp', p.xp, 'avatar', pr.avatar,
      'badge', case when lounge_is_team(p.user_id) then 'team' when p.buys >= 3 then 'vip' when p.buys > 0 then 'customer' end,
      're', (select jsonb_object_agg(e.emoji, e.n) from (select emoji, count(*) n from lounge_reactions where message_id = t.id group by emoji) e),
      'my', (select jsonb_agg(emoji) from lounge_reactions where message_id = t.id and player_id = me.id),
      're_to', case when q.id is not null then jsonb_build_object('id', q.id, 'by', q.player_id, 'name', qp.name, 'body', case when q.is_deleted then null else left(q.body, 80) end) end,
      'match', case when m.id is not null then jsonb_build_object('id', m.id, 'game', m.game, 'to', tg.name, 'to_id', m.target,
         'status', case when m.status = 'open' and m.deadline < now() then 'cancelled' else m.status end, 'p2', p2.name,
         'winner', case m.winner when 1 then p.name when 2 then p2.name when 0 then '' end) end) end order by t.id)
    into r, msgs
  from (select * from lounge_messages x where (x.rev > p_after or x.touched_at > clock_timestamp() - interval '6 seconds') and (p_after > 0 or not x.is_deleted) order by x.id desc limit 60) t
  left join lounge_players p on p.id = t.player_id left join profiles pr on pr.id = p.user_id
  left join lounge_matches m on m.id = t.match_id left join lounge_players p2 on p2.id = m.p2 left join lounge_players tg on tg.id = m.target
  left join lounge_messages q on q.id = t.reply_to left join lounge_players qp on qp.id = q.player_id;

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

-- المتصلون الآن، لاختيار من تتحداه
create or replace function lounge_people(p_token text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me lounge_players := lounge_me(p_token);
begin
  return coalesce((select jsonb_agg(to_jsonb(t)) from (select p.id, p.name, p.xp, pr.avatar,
      case when lounge_is_team(p.user_id) then 'team' when p.buys >= 3 then 'vip' when p.buys > 0 then 'customer' end as badge,
      exists (select 1 from lounge_matches m where p.id in (m.p1, m.p2) and m.status = 'playing' and m.deadline > now()) as busy
    from lounge_players p left join profiles pr on pr.id = p.user_id
    where p.id <> me.id and not p.is_banned and p.last_seen_at > now() - interval '60 seconds' order by 6, p.xp desc limit 60) t), '[]');
end $$;

create or replace function lounge_say(p_token text, p_body text, p_reply bigint default null) returns void language plpgsql security definer set search_path = public as $$
declare me lounge_players; b text; k text; ip text := lounge_ip(); o lounge_messages; mid bigint;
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
  if p_reply is not null then select * into o from lounge_messages where id = p_reply and kind = 'chat' and not is_deleted; end if;   -- حُذفت الأصلية: تُرسل عادية
  insert into lounge_messages (player_id, body, reply_to) values (me.id, b, o.id) returning id into mid;
  if o.player_id <> me.id then perform notice_player(o.player_id, 'reply', me.name || ' رد عليك', b, mid); end if;
  perform lounge_bump(me.id, 'msgs');
end $$;
-- الاسم القديم يبقى لمن لم يحدّث صفحته
create or replace function lounge_send(p_token text, p_body text) returns void language sql security definer set search_path = public as $$ select lounge_say(p_token, p_body, null) $$;

-- p_to = لاعب محدد متصل الآن، أو فارغ = لأي أحد في الشات
create or replace function lounge_duel(p_token text, p_game text, p_to uuid default null) returns uuid language plpgsql security definer set search_path = public as $$
declare me lounge_players; t lounge_players; i uuid; g text := case p_game when 'xo' then 'إكس أو' when 'rps' then 'حجر ورقة مقص' when 'c4' then 'أربعة تربح' when 'mem' then 'لعبة الذاكرة' when 'math' then 'سباق الحساب' when 'box' then 'توصيل المربعات' end;
begin
  me := lounge_me(p_token);
  perform 1 from lounge_players where id = me.id for update;
  if g is null then raise exception 'lounge_bad'; end if;
  if lounge_current(me.id) is not null then raise exception 'lounge_in_match'; end if;
  if (select count(*) from lounge_matches where p1 = me.id and created_at > now() - interval '1 minute') >= 4 then raise exception 'lounge_slow'; end if;
  if p_to is not null then
    select * into t from lounge_players where id = p_to and not is_banned;
    if p_to = me.id then raise exception 'lounge_self'; end if;
    if t.id is null or t.last_seen_at < now() - interval '75 seconds' then raise exception 'lounge_offline'; end if;
    if exists (select 1 from lounge_matches where p_to in (p1, p2) and status = 'playing' and deadline > now()) then raise exception 'lounge_playing'; end if;
    if (select count(*) from lounge_matches where p1 = me.id and target = p_to and status = 'cancelled' and created_at > now() - interval '10 minutes') >= 3 then raise exception 'lounge_enough'; end if;
  end if;
  insert into lounge_matches (game, p1, target, deadline, board) values (p_game, me.id, p_to, now() + interval '2 minutes', repeat('.', case p_game when 'c4' then 42 when 'mem' then 16 when 'box' then 33 else 9 end)) returning id into i;
  insert into lounge_messages (kind, player_id, match_id) values ('challenge', me.id, i);
  if p_to is not null then perform notice_player(p_to, 'challenge', me.name || ' يتحداك', 'في ' || g || '. أقبل خلال دقيقتين', null); end if;
  return i;
end $$;
create or replace function lounge_challenge(p_token text, p_game text) returns uuid language sql security definer set search_path = public as $$ select lounge_duel(p_token, p_game, null) $$;

create or replace function lounge_accept(p_token text, p_match uuid) returns void language plpgsql security definer set search_path = public as $$
declare me lounge_players; m lounge_matches; cur uuid; st jsonb;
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
  if m.target is not null and m.target <> me.id then raise exception 'lounge_not_you'; end if;
  st := lounge_deal(m.game);
  update lounge_matches set p2 = me.id, status = 'playing', turn = 1 + floor(random() * 2)::int, state = st,
    deadline = now() + case m.game when 'math' then interval '94 seconds' else interval '25 seconds' end where id = m.id;
  perform notice_player(m.p1, 'match', me.name || ' قبل تحديك', 'المباراة بدأت، ادخل قبل ما يخلص وقتك', null);
  perform lounge_touch_match(m.id);
end $$;

create or replace function lounge_move(p_token text, p_match uuid, p_move int) returns void language plpgsql security definer set search_path = public as $$
declare me lounge_players; m lounge_matches; side int; c text; b text; l int[]; w int; r int; k int;
begin
  me := lounge_me(p_token);
  perform lounge_tick(p_match);
  select * into m from lounge_matches where id = p_match for update;
  if m.id is null or me.id not in (m.p1, coalesce(m.p2, m.p1)) or m.status <> 'playing' then raise exception 'lounge_gone'; end if;
  side := case when m.p1 = me.id then 1 else 2 end;
  if m.game in ('c4', 'mem', 'box') then
    if m.turn <> side then raise exception 'lounge_turn'; end if;
    c := side::text;
    if m.game = 'c4' then                                               -- 6 صفوف × 7 أعمدة، والقرص ينزل لأسفل خانة فاضية
      if p_move is null or p_move not between 0 and 6 or substr(m.board, p_move + 1, 1) <> '.' then raise exception 'lounge_bad'; end if;
      for r in reverse 5..0 loop w := r * 7 + p_move; exit when substr(m.board, w + 1, 1) = '.'; end loop;
      b := overlay(m.board placing c from w + 1 for 1);
      update lounge_matches set board = b, turn = 3 - side, last = to_jsonb(w), deadline = now() + interval '25 seconds' where id = m.id;
      if lounge_four(b, w) then perform lounge_finish(m.id, side); elsif position('.' in b) = 0 then perform lounge_finish(m.id, 0); end if;
    elsif m.game = 'mem' then
      if p_move is null or p_move not between 0 and 15 or substr(m.board, p_move + 1, 1) <> '.' or p_move = m.m1 then raise exception 'lounge_bad'; end if;
      if m.m1 is null then
        update lounge_matches set m1 = p_move, state = state - 'show', deadline = now() + interval '25 seconds' where id = m.id;
      elsif substr(m.state->>'deck', m.m1 + 1, 1) = substr(m.state->>'deck', p_move + 1, 1) then      -- زوج: له، ويلعب مرة ثانية
        b := overlay(overlay(m.board placing c from m.m1 + 1 for 1) placing c from p_move + 1 for 1);
        update lounge_matches set board = b, m1 = null, s1 = s1 + (side = 1)::int, s2 = s2 + (side = 2)::int, deadline = now() + interval '25 seconds' where id = m.id returning * into m;
        if m.s1 >= 5 then perform lounge_finish(m.id, 1); elsif m.s2 >= 5 then perform lounge_finish(m.id, 2); elsif m.s1 + m.s2 = 8 then perform lounge_finish(m.id, 0); end if;
      else                                                              -- غلط: يبقى مكشوفًا لحظات للاثنين
        update lounge_matches set m1 = null, turn = 3 - side, deadline = now() + interval '25 seconds',
          state = state || jsonb_build_object('show', jsonb_build_array(m.m1, p_move), 'until', extract(epoch from now()) + 3) where id = m.id;
      end if;
    else                                                                -- المربعات: 12 خطًا أفقيًا ثم 12 عموديًا، ثم أصحاب المربعات التسعة
      if p_move is null or p_move not between 0 and 23 or substr(m.board, p_move + 1, 1) <> '.' then raise exception 'lounge_bad'; end if;
      b := overlay(m.board placing c from p_move + 1 for 1); w := 0;
      for r in 0..2 loop for k in 0..2 loop
        if substr(b, 25 + r * 3 + k, 1) = '.' and substr(b, r * 3 + k + 1, 1) <> '.' and substr(b, r * 3 + k + 4, 1) <> '.'
          and substr(b, r * 4 + k + 13, 1) <> '.' and substr(b, r * 4 + k + 14, 1) <> '.' then b := overlay(b placing c from 25 + r * 3 + k for 1); w := w + 1; end if;
      end loop; end loop;
      update lounge_matches set board = b, last = to_jsonb(p_move), turn = case when w > 0 then side else 3 - side end, s1 = s1 + case side when 1 then w else 0 end, s2 = s2 + case side when 2 then w else 0 end,
        deadline = now() + interval '25 seconds' where id = m.id returning * into m;
      if m.s1 >= 5 then perform lounge_finish(m.id, 1); elsif m.s2 >= 5 then perform lounge_finish(m.id, 2); end if;
    end if;
  elsif m.game = 'math' then                                            -- مهلة بين المحاولات، أطول بعد الغلط، ضد التخمين
    if p_move is null then raise exception 'lounge_bad'; end if;
    if greatest((m.state->>'start')::numeric, coalesce((m.state->>('n' || side))::numeric, 0)) > extract(epoch from clock_timestamp()) then raise exception 'lounge_wait'; end if;
    w := (p_move = (m.state->'qs'->(case side when 1 then m.s1 else m.s2 end)->>1)::int)::int;
    update lounge_matches set s1 = s1 + case side when 1 then w else 0 end, s2 = s2 + case side when 2 then w else 0 end,
      state = state || jsonb_build_object('n' || side, extract(epoch from clock_timestamp()) + case w when 1 then 0.5 else 1.5 end, 'w' || side, coalesce((state->>('w' || side))::int, 0) + 1 - w) where id = m.id returning * into m;
    if m.s1 >= 5 then perform lounge_finish(m.id, 1); elsif m.s2 >= 5 then perform lounge_finish(m.id, 2); end if;
  elsif m.game = 'xo' then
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

-- صاحب التحدي يلغيه، والمُتحدّى يرفضه، ومن انسحب وسط المباراة يخسر
create or replace function lounge_leave(p_token text, p_match uuid) returns void language plpgsql security definer set search_path = public as $$
declare me lounge_players; m lounge_matches;
begin
  me := lounge_me(p_token);
  select * into m from lounge_matches where id = p_match for update;
  if m.id is null or me.id not in (m.p1, coalesce(m.p2, m.target, m.p1)) then return; end if;
  if m.status = 'open' then update lounge_matches set status = 'cancelled' where id = m.id; perform lounge_touch_match(m.id);
  elsif m.status = 'playing' then perform lounge_finish(m.id, case when m.p1 = me.id then 2 else 1 end); end if;
end $$;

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
  -- الاقتباس عند غيره يتحدّث، والإشعار المنسوخ يُحذف
  update lounge_messages m set rev = nextval('lounge_rev'), touched_at = clock_timestamp() from lounge_messages q where q.id = m.reply_to and q.is_deleted and not m.is_deleted and (q.id = p_message or q.player_id = pid);
  delete from notices n using lounge_messages q where q.id = n.message_id and q.is_deleted;
end $$;

-- ---------- الصلاحيات ----------
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'lounge\_%' or p.proname like 'notice\_%' or p.proname like 'notices\_%' or p.proname like 'push\_%') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
grant execute on function lounge_pulse(bigint), lounge_sync(text, bigint, text, uuid), lounge_rename(text, text), lounge_send(text, text), lounge_say(text, text, bigint), lounge_react(text, bigint, text),
  lounge_answer(text, bigint, int, text), lounge_challenge(text, text), lounge_duel(text, text, uuid), lounge_people(text), lounge_accept(text, uuid), lounge_move(text, uuid, int), lounge_leave(text, uuid),
  notices_sync(text, bigint, boolean), notices_read(text, bigint), push_save(text, text, text, text), push_drop(text) to anon, authenticated;
grant execute on function lounge_moderate(bigint, boolean) to authenticated;
notify pgrst, 'reload schema';
