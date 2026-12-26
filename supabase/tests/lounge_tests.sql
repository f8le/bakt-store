-- اختبارات 018: الاستراحة (بعد 001..019)
\set ON_ERROR_STOP on
begin;
create function pg_temp.fails(q text, label text, want text default null) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if want is not null and position(want in sqlerrm) = 0 then raise exception 'FAIL: % (خطأ غير متوقع: %)', label, sqlerrm; end if;
    raise notice 'ok: %', label; return; end;
  raise exception 'FAIL: %', label;
end $$;
create function pg_temp.ok(c boolean, label text) returns void language plpgsql as $$
begin if c is not true then raise exception 'FAIL: %', label; end if; raise notice 'ok: %', label; end $$;
create function pg_temp.tok(n int) returns text language sql as $$ select lpad(n::text, 40, 'k') $$;
create function pg_temp.act(u text, ip text default null) returns void language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(u, ''), true), set_config('request.headers', case when ip is null then '' else json_build_object('cf-connecting-ip', ip)::text end, true) $$;
create function pg_temp.pid(n int) returns uuid language sql as $$ select id from lounge_players where token_hash = encode(sha256(convert_to(pg_temp.tok(n), 'UTF8')), 'hex') $$;
create function pg_temp.calm() returns void language sql as $$ update lounge_players set last_msg_at = last_msg_at - interval '10 seconds', last_act_at = null $$;
insert into auth.users (id, email, raw_user_meta_data) values
 ('10000000-0000-0000-0000-000000000001','owner@t.co','{"full_name":"Owner"}'), ('10000000-0000-0000-0000-000000000002','a@t.co','{"full_name":"A"}'),
 ('10000000-0000-0000-0000-000000000003','b@t.co','{"full_name":"B"}'), ('10000000-0000-0000-0000-000000000004','staff@t.co','{}'), ('10000000-0000-0000-0000-000000000005','ban@t.co','{}');
update profiles set role='admin' where id='10000000-0000-0000-0000-000000000001';
update profiles set is_banned=true where id='10000000-0000-0000-0000-000000000005';
select staff_add('staff@t.co', '{}', null);
-- الدخول
select pg_temp.act(null, '1.1.1.1');
select pg_temp.fails($q$select lounge_sync('short')$q$, 'رمز قصير', 'lounge_token');
select pg_temp.fails($q$select lounge_send(pg_temp.tok(1),'x')$q$, 'رمز غير معروف', 'lounge_token');
create temp table j as select lounge_sync(pg_temp.tok(1)) as d;
select pg_temp.ok((select d->'me'->>'name' ~ '^[A-Z][a-z]+_[0-9]+$' and (d->'me'->>'xp')::int = 20 and not (d->'me'->>'registered')::boolean and (d->>'online')::int = 1 from j), 'زائر باسم عشوائي ونقاط الدخول');
select lounge_sync(pg_temp.tok(1));
select pg_temp.ok((select xp = 20 from lounge_players where id = pg_temp.pid(1)), 'نقاط الدخول مرة في اليوم');
select pg_temp.act(null, '2.2.2.2'); select lounge_sync(pg_temp.tok(2));
-- الاسم
select pg_temp.ok(lounge_rename(pg_temp.tok(1), '  أبو  سعد ') = 'أبو سعد', 'تغيير الاسم');
select pg_temp.fails($q$select lounge_rename(pg_temp.tok(2),'أبو سعد')$q$, 'اسم مأخوذ', 'taken');
select pg_temp.fails(format('select lounge_rename(pg_temp.tok(2),%L)', n), 'اسم محجوز ' || n, 'reserved') from unnest(array['BAKT','بكت','الإدارة','أدمن بكت','Support1']) n;
select pg_temp.fails(format('select lounge_rename(pg_temp.tok(2),%L)', n), 'اسم غير صالح ' || n, 'lounge_name') from unnest(array['a','<b>x</b>','a.com','123456789012345678901','0555555555','x@y']) n;
-- الشات
select lounge_send(pg_temp.tok(1), 'هلا بالجميع');
select pg_temp.fails($q$select lounge_send(pg_temp.tok(1),'ثانية')$q$, 'رسالة كل 3 ثوانٍ', 'slow');
select pg_temp.calm();
select pg_temp.fails($q$select lounge_send(pg_temp.tok(1),'هلا بالجميع')$q$, 'تكرار', 'repeat');
select pg_temp.fails(format('select lounge_send(pg_temp.tok(1),%L)', b), 'رابط ' || b, 'lounge_link') from unnest(array['شوف https://x.y','www.site','ادخل evil.com الحين','EVIL.COM','discord.gg/abc','evil' || U&'\200B' || '.com','evil' || U&'\200D' || '.com','t.me/x']) b;
select pg_temp.fails(format('select lounge_send(pg_temp.tok(1),%L)', b), 'خاص ' || b, 'lounge_private') from unnest(array['a.b@mail.com','0555 555 555','٠٥٥٥٥٥٥٥٥٥','+966-55-555-5555','كودي ABCD1-EFGH2-IJKL3','ABCDE12345FGHIJ','0b6e2a52-3f0e-4d5e-9d57-8a3f3a5f1c11']) b;
select pg_temp.fails($q$select lounge_send(pg_temp.tok(1),repeat('س',201))$q$, 'طويلة', 'length'); select pg_temp.fails($q$select lounge_send(pg_temp.tok(1),'   ')$q$, 'فارغة', 'length');
do $$ declare b text; begin foreach b in array array['قيم باس game-pass حلو','فزت 3-1 يا شباب','وش رايكم؟ ok. me too','👨‍👩‍👧 Gamer_482'] loop perform lounge_send(pg_temp.tok(1), b); perform pg_temp.calm(); end loop; end $$;
select pg_temp.ok((select body = '👨‍👩‍👧 Gamer_482' from lounge_messages order by id desc limit 1), 'الرسائل العادية تمر والإيموجي سليم');
select pg_temp.ok((select xp = 50 from lounge_players where id = pg_temp.pid(1)), 'تحدي 5 رسائل +30');
-- التفاعل والتحديث الجزئي
truncate j; insert into j select lounge_sync(pg_temp.tok(2)); update lounge_messages set touched_at = touched_at - interval '1 minute';
select pg_temp.ok((select jsonb_array_length(d->'messages') = 5 from j), 'الدخول يجلب الرسائل');
select pg_temp.ok((select jsonb_array_length(lounge_sync(pg_temp.tok(2), (d->>'rev')::bigint)->'messages') = 0 from j), 'لا جديد = لا شيء');
select lounge_react(pg_temp.tok(2), (select min(id) from lounge_messages), '🔥');
select pg_temp.ok((select x->0->'re'->>'🔥' = '1' and x->0->'my' ? '🔥' and jsonb_array_length(x) = 1 from (select lounge_sync(pg_temp.tok(2), (d->>'rev')::bigint)->'messages' x from j) z), 'التفاعل يصل كتغيير واحد');
select pg_temp.calm(); select lounge_react(pg_temp.tok(2), (select min(id) from lounge_messages), '🔥');
select pg_temp.ok(not exists (select 1 from lounge_reactions), 'الضغط ثانية يلغيه'); select pg_temp.calm();
select pg_temp.fails($q$select lounge_react(pg_temp.tok(2), (select min(id) from lounge_messages), '💩')$q$, 'إيموجي خارج القائمة');
-- إكس أو
create temp table m as select lounge_challenge(pg_temp.tok(1), 'xo') id;
select pg_temp.fails($q$select lounge_challenge(pg_temp.tok(1),'xo')$q$, 'مباراة واحدة في الوقت', 'in_match');
select pg_temp.fails($q$select lounge_accept(pg_temp.tok(1),(select id from m))$q$, 'لا يقبل تحديه', 'self');
select lounge_accept(pg_temp.tok(2), (select id from m));
select pg_temp.act(null, '3.3.3.3'); select lounge_sync(pg_temp.tok(3));
select pg_temp.fails($q$select lounge_accept(pg_temp.tok(3),(select id from m))$q$, 'اكتملت', 'gone');
select pg_temp.fails($q$select lounge_move(pg_temp.tok(3),(select id from m),0)$q$, 'غريب لا يلعب', 'gone');
select pg_temp.ok((lounge_sync(pg_temp.tok(3), 0, 'match', (select id from m))->>'match') is null, 'غريب لا يرى المباراة');
update lounge_matches set turn = 1;
select pg_temp.fails($q$select lounge_move(pg_temp.tok(2),(select id from m),0)$q$, 'ليس دوره', 'turn');
select lounge_move(pg_temp.tok(1),(select id from m),0);
select pg_temp.fails($q$select lounge_move(pg_temp.tok(2),(select id from m),0)$q$, 'خانة مشغولة', 'bad'); select pg_temp.fails($q$select lounge_move(pg_temp.tok(2),(select id from m),9)$q$, 'خانة خارج اللوح', 'bad');
select lounge_move(pg_temp.tok(2),(select id from m),3); select lounge_move(pg_temp.tok(1),(select id from m),1); select lounge_move(pg_temp.tok(2),(select id from m),4); select lounge_move(pg_temp.tok(1),(select id from m),2);
select pg_temp.ok((select status='done' and winner=1 and xp1=30 and xp2=5 from lounge_matches), 'فوز إكس أو');
select pg_temp.ok((select xp = 50+30+50 from lounge_players where id = pg_temp.pid(1)), 'نقاط الفوز + تحدي الفوز');
select pg_temp.fails($q$select lounge_move(pg_temp.tok(2),(select id from m),8)$q$, 'لا لعب بعد النهاية', 'gone');
-- حجر ورقة مقص: كل الاحتمالات، والاختيار مخفي
update m set id = lounge_challenge(pg_temp.tok(1), 'rps'); select lounge_accept(pg_temp.tok(2), (select id from m));
select lounge_move(pg_temp.tok(1),(select id from m),0);
select pg_temp.ok((select (x->>'opp_ready')::boolean and x::text not like '%"opp_pick"%' and x->>'my_pick' is null from (select lounge_sync(pg_temp.tok(2),0,'match')->'match' x) z), 'اختيار الخصم مخفي');
select pg_temp.fails($q$select lounge_move(pg_temp.tok(1),(select id from m),1)$q$, 'لا يغيّر اختياره', 'once');
select lounge_move(pg_temp.tok(2),(select id from m),2);
select pg_temp.ok((select s1=1 and s2=0 and last='[0,2]' from lounge_matches where id=(select id from m)), 'حجر يغلب مقص');
select lounge_move(pg_temp.tok(1),(select id from m),1); select lounge_move(pg_temp.tok(2),(select id from m),1);
select pg_temp.ok((select s1=1 and s2=0 and rounds=2 from lounge_matches where id=(select id from m)), 'التعادل يُعاد');
select lounge_move(pg_temp.tok(1),(select id from m),0); select lounge_move(pg_temp.tok(2),(select id from m),1);
select pg_temp.ok((select s2=1 from lounge_matches where id=(select id from m)), 'ورقة تغلب حجر');
select lounge_move(pg_temp.tok(2),(select id from m),1); select lounge_move(pg_temp.tok(1),(select id from m),2);
select pg_temp.ok((select status='done' and winner=1 and xp1=20 and xp2=5 from lounge_matches where id=(select id from m)), 'مقص يغلب ورقة وتنتهي عند 2');
-- انتهاء الوقت والانسحاب والحد مع نفس الخصم
create function pg_temp.play(g text) returns void language plpgsql as $$ begin update lounge_matches set created_at = created_at - interval '2 minutes'; update m set id = lounge_challenge(pg_temp.tok(1), g); perform lounge_accept(pg_temp.tok(2), (select id from m)); end $$;
select pg_temp.play('xo'); update lounge_matches set turn = 1, deadline = now() - interval '1 second' where id=(select id from m); select lounge_sync(pg_temp.tok(2));
select pg_temp.ok((select status='done' and winner=2 and xp2=30 from lounge_matches where id=(select id from m)), 'من تأخر يخسر');
select pg_temp.play('xo'); select lounge_leave(pg_temp.tok(2),(select id from m));
select pg_temp.ok((select winner=1 and xp1=0 and xp2=0 from lounge_matches where id=(select id from m)), 'المنسحب يخسر، ورابع مباراة مع نفس الخصم بلا نقاط');
select pg_temp.play('rps'); update lounge_matches set deadline = now() - interval '1 second' where id=(select id from m); select lounge_sync(pg_temp.tok(2));
select pg_temp.ok((select status='cancelled' from lounge_matches where id=(select id from m)), 'لم يلعب أحد = تُلغى');
update m set id = lounge_challenge(pg_temp.tok(3), 'xo'); select pg_temp.act(null,'3.3.3.3'); select lounge_sync(pg_temp.tok(4)); select lounge_accept(pg_temp.tok(4),(select id from m)); select lounge_leave(pg_temp.tok(4),(select id from m));
select pg_temp.ok((select winner=1 and xp1=0 from lounge_matches where id=(select id from m)), 'نفس الشبكة بلا نقاط');
-- الأسئلة
truncate j; insert into j select lounge_sync(pg_temp.tok(1),0,'quiz')->'round';
select pg_temp.ok((select jsonb_array_length(d->'options')=4 and d->>'answer' is null and not (d->>'over')::boolean and (d->>'left')::int between 14000 and 15000 from j), 'السؤال بلا إجابة');
select pg_temp.ok((select lounge_sync(pg_temp.tok(2),0,'quiz')->'round'->>'id' = d->>'id' from j), 'نفس السؤال للجميع');
select pg_temp.ok((select r.options[r.answer+1] = q.options[1] from lounge_rounds r join lounge_questions q on q.q = r.q), 'الخلط يحفظ الإجابة الصحيحة');
create temp table b4 as select xp from lounge_players where id = pg_temp.pid(1);
select lounge_answer(pg_temp.tok(1), id, answer) from lounge_rounds where kind='quiz';
select pg_temp.fails($q$select lounge_answer(pg_temp.tok(1), id, 0) from lounge_rounds where kind='quiz'$q$, 'إجابة واحدة', 'once');
select lounge_answer(pg_temp.tok(2), id, (answer+1)%4) from lounge_rounds where kind='quiz';
select pg_temp.ok((select x->'round'->>'answer' is null and x->'round'->'mine'->>'correct' is null from (select lounge_sync(pg_temp.tok(2),0,'quiz') x) z), 'لا كشف قبل النهاية');
select pg_temp.ok((select p.xp - b4.xp between 14 and 15 from lounge_players p, b4 where p.id = pg_temp.pid(1)), 'الصحيح والسريع ياخذ أكثر');
update lounge_rounds set ends_at = now() - interval '1 second';
select pg_temp.ok((select (x->>'over')::boolean and x->>'answer' is not null and jsonb_array_length(x->'top')=1 and x->'mine'->>'correct'='false' from (select lounge_sync(pg_temp.tok(2),0,'quiz')->'round' x) z), 'النتيجة بعد النهاية');
select pg_temp.fails($q$select lounge_answer(pg_temp.tok(3), id, 0) from lounge_rounds where kind='quiz'$q$, 'بعد الوقت', 'late');
-- أسرع كتابة
select lounge_sync(pg_temp.tok(1),0,'type');
select pg_temp.ok((lounge_answer(pg_temp.tok(1),(select max(id) from lounge_rounds where kind='type'),null,'غلط')->>'ok')='false', 'كتابة خاطئة');
select pg_temp.fails($q$select lounge_answer(pg_temp.tok(1), id, null, q) from lounge_rounds where kind='type'$q$, 'أسرع من البشر', 'fast');
update lounge_rounds set starts_at = now() - interval '5 seconds', q = 'أسطورة الاستراحة' where kind='type';
select pg_temp.ok((lounge_answer(pg_temp.tok(1),(select max(id) from lounge_rounds where kind='type'),null,' اسطوره  الإستراحة ')->>'ok')='true', 'يتسامح مع الهمزات والتاء');
select pg_temp.fails($q$select lounge_answer(pg_temp.tok(2), id, null, q) from lounge_rounds where kind='type'$q$, 'فائز واحد', 'late');
-- الحد اليومي
select lounge_give(pg_temp.pid(3), 'quiz', g::text, 15, 150) from generate_series(1,15) g;
select pg_temp.ok((select sum(xp)=150 from lounge_xp where player_id=pg_temp.pid(3) and reason='quiz'), 'حد يومي 150');
-- الطلبات الحقيقية
insert into products (id, slug, name, price_halalas, product_type) values ('20000000-0000-0000-0000-000000000001','t-l','Xbox Game Pass',5000,'code');
insert into inventory_items (product_id, secret) select '20000000-0000-0000-0000-000000000001', 's'||g from generate_series(1,20) g;
select pg_temp.act('10000000-0000-0000-0000-000000000002', '5.5.5.5'); select lounge_sync(null);
select pg_temp.ok((lounge_sync(null)->'me'->>'registered')::boolean and (lounge_sync(null)->'me'->>'badge') is null, 'المسجّل بلا رمز');
create temp table o as select (create_cart_order(u::uuid, '[{"product_id":"20000000-0000-0000-0000-000000000001","qty":1}]', null, 'k'||n)).id, n from (values ('10000000-0000-0000-0000-000000000002',1),('10000000-0000-0000-0000-000000000003',2)) v(u,n);
update orders set payment_status='paid' where id in (select id from o);
select pg_temp.ok((lounge_sync(null)->'me'->>'badge')='customer', 'شارة عميل من لحظة الدفع');
select pg_temp.ok((lounge_pulse(0)->>'last')='0', 'لا إشعار قبل التسليم');
select fulfill_order(id) from o;
select pg_temp.ok((select xp = 520 from lounge_players where user_id='10000000-0000-0000-0000-000000000002'), 'طلب مُسلَّم +500');
select pg_temp.ok((select jsonb_array_length(x->'events')=2 and x->'events'->0->>'body'='⚡ تم تسليم كود Xbox Game Pass الآن' from (select lounge_pulse(0) x) z), 'إشعار التسليم بلا بيانات مشترٍ');
select pg_temp.ok((select jsonb_array_length(lounge_pulse((lounge_pulse(0)->>'last')::bigint)->'events')=0), 'لا يتكرر');
select pg_temp.act('10000000-0000-0000-0000-000000000003', '6.6.6.6'); select lounge_sync(null);
select pg_temp.ok((select xp = 520 from lounge_players where user_id='10000000-0000-0000-0000-000000000003'), 'من اشترى قبل دخوله ياخذ نقاطه');
update orders set payment_status='refunded' where id=(select id from o where n=2);
select pg_temp.ok((select xp = 20 and buys = 0 from lounge_players where user_id='10000000-0000-0000-0000-000000000003'), 'الاسترداد يسحب النقاط والشارة');
-- خطأ في الاستراحة لا يوقف التسليم
alter table lounge_messages rename to lounge_messages_x;
create temp table o3 as select (create_cart_order('10000000-0000-0000-0000-000000000003', '[{"product_id":"20000000-0000-0000-0000-000000000001","qty":1}]', null, 'k3')).id;
update orders set payment_status='paid' where id=(select id from o3); select fulfill_order((select id from o3));
select pg_temp.ok((select fulfillment_status='fulfilled' from orders where id=(select id from o3)), 'التسليم ينجح ولو تعطلت الاستراحة');
alter table lounge_messages_x rename to lounge_messages;
-- الصدارة والجوائز
select pg_temp.act('10000000-0000-0000-0000-000000000001', '7.7.7.7'); select lounge_sync(null);
select pg_temp.act('10000000-0000-0000-0000-000000000004', '8.8.8.8'); select lounge_sync(null);
select pg_temp.ok((lounge_sync(null)->'me'->>'badge')='team', 'شارة الفريق');
select pg_temp.ok((select count(*)=2 and bool_and(user_id is not null) from lounge_top(lounge_week())), 'الصدارة بلا زوار ولا فريق');
select pg_temp.ok(lounge_week('2026-12-26 20:59+00')='2026-12-20' and lounge_week('2026-12-26 21:00+00')='2026-12-27', 'الأسبوع يبدأ الأحد بتوقيت الرياض');
select pg_temp.fails($q$select lounge_award(lounge_week(), null)$q$, 'لا صرف قبل نهاية الأسبوع', 'week_open');
select pg_temp.fails($q$select lounge_award(lounge_week()-6, null)$q$, 'تاريخ ليس بداية أسبوع', 'week_open');
update lounge_xp set created_at = created_at - interval '7 days';
select pg_temp.ok(not exists (select 1 from lounge_top(lounge_week())), 'التصفير الأسبوعي');
select pg_temp.ok(lounge_award(lounge_week()-7, '10000000-0000-0000-0000-000000000001')=2, 'صرف الجوائز');
select pg_temp.fails($q$select lounge_award(lounge_week()-7, null)$q$, 'مرة واحدة', 'already_awarded');
create temp table w as select * from lounge_winners(lounge_week()-7);
select pg_temp.ok((select array_agg(percent order by rank) = '{15,5}' from w), '15 ثم 5');
create temp table q as select '[{"product_id":"20000000-0000-0000-0000-000000000001","qty":1}]'::jsonb c;
select pg_temp.ok((select (quote_cart(w.user_id, c, code)->>'discount')::int = 750 from w, q where rank=1), 'خصم 15% من 50 ر.س');
select pg_temp.ok((select quote_cart('10000000-0000-0000-0000-000000000004', c, code)->'coupon'->>'error'='coupon_invalid' and quote_cart(null, c, code)->'coupon'->>'error'='coupon_invalid' from w, q where rank=1), 'الكوبون لصاحبه فقط');
select pg_temp.act((select user_id::text from w where rank=1)); select pg_temp.ok((select lounge_sync(null,0,'board')->'board'->'prize'->>'code' = code from w where rank=1), 'الفائز يرى كوده');
create temp table ow as select (create_cart_order(user_id, c, code, 'win')).id from w, q where rank=1;
update orders set payment_status='paid' where id = (select id from ow);
select pg_temp.ok((select quote_cart(w.user_id, c, code)->'coupon'->>'error'='coupon_used_up' from w, q where rank=1), 'مرة واحدة فقط');
select pg_temp.ok((lounge_sync(null,0,'board')->'board'->>'prize') is null, 'يختفي بعد الاستخدام');
select pg_temp.fails($q$insert into coupons (code,amount_halalas,percent) values ('BOTH1',100,10)$q$, 'مبلغ أو نسبة وليس الاثنين'); select pg_temp.fails($q$insert into coupons (code) values ('NONE1')$q$, 'لا بد من أحدهما');
-- الإشراف
select pg_temp.fails($q$select lounge_moderate(1)$q$, 'العميل لا يحذف', 'forbidden');
select pg_temp.act(null); select pg_temp.fails($q$select lounge_moderate(1)$q$, 'الزائر لا يحذف', 'forbidden');
select pg_temp.act('10000000-0000-0000-0000-000000000004'); select pg_temp.fails($q$select lounge_moderate(1)$q$, 'الموظف لا يحذف', 'forbidden');
select pg_temp.act('10000000-0000-0000-0000-000000000001', '7.7.7.7');
select lounge_moderate((select min(id) from lounge_messages where kind='chat'));
select pg_temp.ok((select count(*)=1 from lounge_messages where is_deleted and body=''), 'حذف رسالة');
select lounge_moderate((select max(id) from lounge_messages where kind='chat'), true);
select pg_temp.ok((select bool_and(is_deleted) from lounge_messages where player_id=pg_temp.pid(1)), 'الحظر يحذف كل رسائله');
select pg_temp.act(null,'1.1.1.1'); update lounge_players set ip_hash=lounge_ip() where id=pg_temp.pid(1);
select pg_temp.fails($q$select lounge_sync(pg_temp.tok(1))$q$, 'المحظور لا يدخل', 'banned'); select pg_temp.fails($q$select lounge_sync(pg_temp.tok(99))$q$, 'ولا باسم جديد', 'banned');
select pg_temp.act('10000000-0000-0000-0000-000000000005'); select pg_temp.fails($q$select lounge_sync(null)$q$, 'المحظور من المتجر لا يدخل', 'banned');
-- إغراق الزوار
select pg_temp.act(null,'9.9.9.9'); select count(lounge_sync(pg_temp.tok(g))) from generate_series(200,229) g;
select pg_temp.fails($q$select lounge_sync(pg_temp.tok(230))$q$, 'حد الزوار من نفس الشبكة', 'busy');
-- الصلاحيات: 13 دالة للزائر (بعد 019)، ولا جدول
select pg_temp.ok((select count(*)=13 from pg_proc where proname like 'lounge\_%' and has_function_privilege('anon', oid, 'execute')), 'دوال الزائر 13 فقط');
select pg_temp.ok((select count(*)=14 from pg_proc where proname like 'lounge\_%' and has_function_privilege('authenticated', oid, 'execute')), 'دوال المسجّل 14 فقط');
select pg_temp.ok(not exists (select 1 from pg_class c, unnest(array['anon','authenticated']) r where c.relname like 'lounge\_%' and c.relkind='r' and (has_table_privilege(r, c.oid, 'select') or has_table_privilege(r, c.oid, 'insert') or has_table_privilege(r, c.oid, 'update') or has_table_privilege(r, c.oid, 'delete'))), 'لا وصول مباشر للجداول');
select pg_temp.ok(not has_function_privilege('authenticated','admin_coupons()','execute') and not has_function_privilege('anon','coupon_eval(uuid,text,jsonb)','execute'), 'دوال الكوبونات للسيرفر');
set local role anon; select set_config('request.jwt.claim.sub','',true), set_config('request.headers','{"cf-connecting-ip":"4.4.4.4"}',true);
select lounge_sync(repeat('z',40),0,v) from unnest(array['chat','quiz','type','quests','board']) v; select lounge_pulse();
reset role;
select 'LOUNGE: ALL PASS';
rollback;
