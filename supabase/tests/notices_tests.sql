-- اختبارات 019: الإشعارات والردود والتحدي المباشر والألعاب الجديدة (بعد 001..019)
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

create temp table m (id uuid); insert into m values (null);
create function pg_temp.mv(n int, i int) returns void language sql as $$ select lounge_move(pg_temp.tok(n), (select id from m), i) $$;
create function pg_temp.mj(n int) returns jsonb language sql as $$ select lounge_sync(pg_temp.tok(n), 0, 'match', (select id from m))->'match' $$;
create function pg_temp.row() returns lounge_matches language sql as $$ select * from lounge_matches where id = (select id from m) $$;
create function pg_temp.away(n int) returns void language sql as $$ update lounge_players set last_seen_at = now() - interval '40 seconds' where id = pg_temp.pid(n) $$;
create function pg_temp.start(g text, tg int default 2) returns void language plpgsql as $$ begin
  update lounge_matches set created_at = created_at - interval '2 days'; update lounge_players set last_seen_at = clock_timestamp();
  update m set id = lounge_duel(pg_temp.tok(1), g, pg_temp.pid(tg)); perform lounge_accept(pg_temp.tok(tg), (select id from m)); update lounge_matches set turn = 1 where id = (select id from m); end $$;
select pg_temp.act(null,'1.1.1.1'), lounge_sync(pg_temp.tok(1)); select pg_temp.act(null,'2.2.2.2'), lounge_sync(pg_temp.tok(2)); select pg_temp.act(null,'3.3.3.3'), lounge_sync(pg_temp.tok(3));
select lounge_rename(pg_temp.tok(1),'سعد'), lounge_rename(pg_temp.tok(2),'فهد');
delete from notices;
-- الرد
select lounge_say(pg_temp.tok(1), 'كم ينتظر الكود؟');
create temp table r as select max(id) id from lounge_messages;
select lounge_say(pg_temp.tok(2), 'دقيقة بالكثير', (select id from r));
create temp table j as select lounge_sync(pg_temp.tok(3))->'messages'->1 d;
select pg_temp.ok((select d->'re_to'->>'body'='كم ينتظر الكود؟' and d->'re_to'->>'name'='سعد' and d->'re_to'->>'by'=pg_temp.pid(1)::text from j), 'الرد يحمل اقتباسه');
select pg_temp.ok((select count(*)=1 and bool_and(player_id=pg_temp.pid(1) and kind='reply' and title='فهد رد عليك' and body='دقيقة بالكثير') from notices), 'إشعار لصاحب الرسالة فقط');
select pg_temp.calm(); select lounge_say(pg_temp.tok(1), 'أرد على نفسي', (select id from r)); select pg_temp.ok((select count(*)=1 from notices), 'الرد على النفس بلا إشعار');
select pg_temp.calm(); select lounge_say(pg_temp.tok(2), 'رد على مجهول', 999999); select pg_temp.ok((select reply_to is null from lounge_messages order by id desc limit 1), 'رد على رسالة غير موجودة يُرسل عاديًا');
select pg_temp.calm(); select pg_temp.fails($q$select lounge_say(pg_temp.tok(2),'ادخل evil.com',(select id from r))$q$, 'الرد يخضع لنفس المنع', 'link');
select pg_temp.calm(); select lounge_send(pg_temp.tok(2), 'الاسم القديم يعمل');
select pg_temp.ok((select (x->>'unread')::int=1 and x->'new'->0->>'kind'='reply' and jsonb_array_length(x->'items')=0 from (select notices_sync(pg_temp.tok(1)) x) z), 'الجرس');
select pg_temp.ok((notices_sync(pg_temp.tok(2))->>'unread')='0' and (notices_sync('zzz')->>'unread')='0' and (notices_sync(null)->>'unread')='0', 'لا يرى غيره إشعاراته');
select notices_read(pg_temp.tok(2), 99999999); select pg_temp.ok((notices_sync(pg_temp.tok(1))->>'unread')='1', 'لا يعلّم إشعارات غيره');
select lounge_sync(pg_temp.tok(1), 0, 'board'); select pg_temp.ok((notices_sync(pg_temp.tok(1))->>'unread')='1', 'الصدارة لا تعلّم الرد مقروءًا');
select lounge_sync(pg_temp.tok(1), 0, 'chat'); select pg_temp.ok((notices_sync(pg_temp.tok(1),0,true)->>'unread')='0' and jsonb_array_length(notices_sync(pg_temp.tok(1),0,true)->'items')=1, 'فتح الشات يعلّمه مقروءًا ويبقى في القائمة');
-- المتصلون والتحدي المباشر
select pg_temp.ok((select jsonb_array_length(x)=2 and not x::text like '%سعد%' and not (x->0->>'busy')::boolean from (select lounge_people(pg_temp.tok(1)) x) z), 'المتصلون بدوني');
select pg_temp.away(3); update lounge_players set last_seen_at = now() - interval '2 minutes' where id = pg_temp.pid(3);
select pg_temp.ok(jsonb_array_length(lounge_people(pg_temp.tok(1)))=1, 'الغائب لا يظهر');
select pg_temp.fails($q$select lounge_duel(pg_temp.tok(1),'xo',pg_temp.pid(3))$q$, 'تحدي غائب', 'offline'); select pg_temp.fails($q$select lounge_duel(pg_temp.tok(1),'xo',pg_temp.pid(1))$q$, 'تحدي النفس', 'self');
select pg_temp.fails($q$select lounge_duel(pg_temp.tok(1),'zz')$q$, 'لعبة غير معروفة', 'bad');
update m set id = lounge_duel(pg_temp.tok(1), 'c4', pg_temp.pid(2));
select pg_temp.ok((select kind='challenge' and player_id=pg_temp.pid(2) and title='سعد يتحداك' and body like '%أربعة تربح%' from notices order by id desc limit 1), 'إشعار التحدي');
select pg_temp.ok((select x->>'to'='فهد' and x->>'to_id'=pg_temp.pid(2)::text from (select lounge_sync(pg_temp.tok(2),0,'board')->'messages'->-1->'match' x) z), 'التحدي يظهر باسمه');
select lounge_sync(pg_temp.tok(3)); select pg_temp.fails($q$select lounge_accept(pg_temp.tok(3),(select id from m))$q$, 'غيره لا يقبله', 'not_you');
select lounge_leave(pg_temp.tok(3),(select id from m)); select pg_temp.ok((pg_temp.row()).status='open', 'غيره لا يرفضه');
select lounge_leave(pg_temp.tok(2),(select id from m)); select pg_temp.ok((pg_temp.row()).status='cancelled', 'الرفض يلغيه');
update lounge_matches set created_at = created_at - interval '2 minutes';
update m set id = lounge_duel(pg_temp.tok(1),'c4',pg_temp.pid(2)); select lounge_leave(pg_temp.tok(2),(select id from m)); update m set id = lounge_duel(pg_temp.tok(1),'c4',pg_temp.pid(2)); select lounge_leave(pg_temp.tok(2),(select id from m));
select pg_temp.fails($q$select lounge_duel(pg_temp.tok(1),'c4',pg_temp.pid(2))$q$, 'رفضه 3 مرات = يكفي', 'enough');
-- أربعة تربح
select pg_temp.start('c4'); select pg_temp.ok((select title='فهد قبل تحديك' and player_id=pg_temp.pid(1) from notices order by id desc limit 1), 'إشعار القبول');
select pg_temp.fails($q$select lounge_duel(pg_temp.tok(3),'xo',pg_temp.pid(2))$q$, 'مشغول بمباراة', 'playing');
select pg_temp.fails('select pg_temp.mv(2,0)', 'ليس دوره', 'turn'); select pg_temp.fails('select pg_temp.mv(1,7)', 'عمود خارج اللوح', 'bad'); select pg_temp.fails('select pg_temp.mv(1,-1)', 'عمود سالب', 'bad');
select pg_temp.mv(1,3); select pg_temp.ok(position('1' in (pg_temp.row()).board)=39 and (pg_temp.row()).turn=2, 'القرص ينزل للأسفل');
select pg_temp.mv(2,3); select pg_temp.ok(position('2' in (pg_temp.row()).board)=32, 'والثاني فوقه');
select pg_temp.mv(1,3); select pg_temp.mv(2,3); select pg_temp.mv(1,3); select pg_temp.mv(2,3); select pg_temp.fails('select pg_temp.mv(1,3)', 'عمود ممتلئ', 'bad');
select pg_temp.mv(1,2); select pg_temp.mv(2,6); select pg_temp.mv(1,1); select pg_temp.mv(2,6); select pg_temp.ok((pg_temp.row()).status='playing','ثلاثة لا تكفي'); select pg_temp.mv(1,0);
select pg_temp.ok((select x.status='done' and x.winner=1 and x.xp1=30 from (select (pg_temp.row()).*) x), 'أربعة أفقيًا = فوز و30');
select pg_temp.ok(lounge_four(repeat('.',14)||'1......1......1......1......',14) and lounge_four('1.......1.......1.......1'||repeat('.',17),24) and lounge_four('...1.....1.....1.....1'||repeat('.',20),9) and lounge_four('...1.....1.....1.....1'||repeat('.',20),21), 'عمودي وقطري بالاتجاهين');
select pg_temp.ok(not lounge_four('....11111'||repeat('.',33),4) and not lounge_four('....11111'||repeat('.',33),8), 'لا يلتف على حافة الصف');
-- الذاكرة
select pg_temp.start('mem'); update lounge_matches set state='{"deck":"abcdefghabcdefgh"}' where id=(select id from m);
select pg_temp.ok((select x->'cards' = (select jsonb_agg(null::int) from generate_series(1,16)) and not x::text like '%deck%' and not x::text like '%abcd%' from (select pg_temp.mj(2) x) z), 'الأوراق مخفية');
select pg_temp.mv(1,0); select pg_temp.ok((pg_temp.mj(2)->'cards'->>0)='0' and (pg_temp.mj(2)->'cards'->>1) is null, 'المكشوف فقط يظهر للاثنين'); select pg_temp.fails('select pg_temp.mv(1,0)', 'نفس الورقة', 'bad');
select pg_temp.mv(1,1); select pg_temp.ok((pg_temp.row()).turn=2 and (pg_temp.mj(2)->'cards'->>1)='1' and (pg_temp.mj(1)->'cards'->>0)='0', 'الغلط يبقى مكشوفًا لحظات والدور للثاني');
update lounge_matches set state = state || '{"until":0}' where id=(select id from m); select pg_temp.ok((pg_temp.mj(1)->'cards'->>0) is null, 'ثم يختفي');
select pg_temp.mv(2,2); select pg_temp.mv(2,10); select pg_temp.ok((pg_temp.row()).turn=2 and (pg_temp.row()).s2=1, 'الزوج نقطة ودور ثانٍ'); select pg_temp.fails('select pg_temp.mv(2,2)', 'ورقة مأخوذة', 'bad');
select pg_temp.mv(2,i) from unnest(array[3,11,4,12,5,13,6,14]) i; select pg_temp.ok((select x.status='done' and x.winner=2 and x.s2=5 and x.xp2=25 from (select (pg_temp.row()).*) x), '5 أزواج = فوز');
-- الحساب
select pg_temp.start('math'); select pg_temp.ok((select (x->>'starts')::int between 3000 and 4000 and x->>'q' is null and not x::text like '%qs%' from (select pg_temp.mj(1) x) z), 'عد تنازلي والسؤال مخفي'); select pg_temp.fails('select pg_temp.mv(1,1)', 'قبل البداية', 'wait');
select pg_temp.ok((select bool_and(case split_part(q->>0,' ',2) when '+' then split_part(q->>0,' ',1)::int+split_part(q->>0,' ',3)::int when '-' then split_part(q->>0,' ',1)::int-split_part(q->>0,' ',3)::int else split_part(q->>0,' ',1)::int*split_part(q->>0,' ',3)::int end=(q->>1)::int and (q->>1)::int>0) from generate_series(1,200), lateral (select lounge_deal('math') d) d, jsonb_array_elements(d->'qs') q), 'كل إجابة صحيحة وموجبة');
create function pg_temp.go() returns void language sql as $$ update lounge_matches set state = (state || '{"start":0}') - 'n1' - 'n2' where id=(select id from m) $$; select pg_temp.go();
select pg_temp.ok(pg_temp.mj(1)->>'q' = pg_temp.mj(2)->>'q' and position('=' in pg_temp.mj(1)->>'q')=0, 'نفس السؤال للاثنين');
select pg_temp.mv(1,-5); select pg_temp.ok((pg_temp.mj(1)->>'wrong')='1' and (pg_temp.row()).s1=0, 'الغلط لا يُحسب'); select pg_temp.fails('select pg_temp.mv(1,1)', 'مهلة بعد الغلط', 'wait');
do $$ begin for i in 0..4 loop perform pg_temp.go(); perform pg_temp.mv(1, ((pg_temp.row()).state->'qs'->i->>1)::int); end loop; end $$;
select pg_temp.ok((select x.status='done' and x.winner=1 and x.xp1=20 from (select (pg_temp.row()).*) x), '5 صح = فوز');
select pg_temp.start('math'); update lounge_matches set deadline=now()-interval '1 second' where id=(select id from m); select lounge_sync(pg_temp.tok(1)); select pg_temp.ok((pg_temp.row()).status='cancelled','لم يحل أحد = تُلغى');
select pg_temp.start('math'); update lounge_matches set s2=2, deadline=now()-interval '1 second' where id=(select id from m); select lounge_sync(pg_temp.tok(1)); select pg_temp.ok((pg_temp.row()).winner=2,'انتهى الوقت = الأكثر حلًا');
-- المربعات
select pg_temp.start('box'); select pg_temp.fails('select pg_temp.mv(1,24)', 'خط خارج اللوح', 'bad');
select pg_temp.mv(1,0); select pg_temp.mv(2,3); select pg_temp.fails('select pg_temp.mv(1,3)', 'خط مرسوم', 'bad'); select pg_temp.mv(1,12); select pg_temp.mv(2,13);
select pg_temp.ok((select x.s2=1 and x.turn=2 and substr(x.board,25,1)='2' from (select (pg_temp.row()).*) x), 'من قفل المربع ياخذه ويكمل');
do $$ declare b text; begin for i in 0..23 loop b := (pg_temp.row()).board; exit when (pg_temp.row()).status='done'; if substr(b,i+1,1)='.' then perform pg_temp.mv((pg_temp.row()).turn, i); end if; end loop; end $$;
select pg_temp.ok((select x.status='done' and x.winner in (1,2) and greatest(x.s1,x.s2)>=5 and length(x.board)=33 from (select (pg_temp.row()).*) x), 'تنتهي عند 5 مربعات');
select pg_temp.start('box'); update lounge_matches set deadline=now()-interval '1 second' where id=(select id from m); select lounge_sync(pg_temp.tok(2)); select pg_temp.ok((pg_temp.row()).winner=2,'من تأخر يخسر');
-- تحدٍّ قديم غادر صاحبه
update lounge_matches set created_at=created_at-interval '2 days'; update m set id=lounge_duel(pg_temp.tok(1),'xo'); update lounge_matches set deadline=now()-interval '1 second' where id=(select id from m); select lounge_sync(pg_temp.tok(3)); select pg_temp.ok((pg_temp.row()).status='cancelled','يُقفل من أي متصل');
-- الإزعاج
delete from notices; select notice_player(pg_temp.pid(2),'reply','x','y',null) from generate_series(1,40); select pg_temp.ok((select count(*)=30 from notices),'30 إشعارًا في الساعة بحد أقصى');
-- الإشراف يحذف النسخ
delete from notices; select pg_temp.calm(); select lounge_say(pg_temp.tok(1),'أصل'); select pg_temp.calm(); select lounge_say(pg_temp.tok(2),'كلام سيئ',(select max(id) from lounge_messages)); select pg_temp.calm(); select lounge_say(pg_temp.tok(1),'اقتباس',(select max(id) from lounge_messages));
select pg_temp.act('10000000-0000-0000-0000-000000000001'); select lounge_moderate((select id from lounge_messages where body='كلام سيئ')); select pg_temp.act(null,'3.3.3.3');
select pg_temp.ok(not exists (select 1 from notices where body='كلام سيئ') and (select x->'re_to'->>'body' is null and x->>'body'='اقتباس' from (select lounge_sync(pg_temp.tok(3))->'messages'->-1 x) z), 'الحذف يشمل الإشعار والاقتباس');
-- الطلبات
delete from notices; insert into products (id, slug, name, price_halalas, product_type, low_stock_threshold) values ('20000000-0000-0000-0000-000000000001','n-l','Game Pass',5000,'code',2);
insert into inventory_items (product_id, secret) select '20000000-0000-0000-0000-000000000001','SECRET'||g from generate_series(1,4) g;
create function pg_temp.buy(q int, k text) returns uuid language plpgsql as $$ declare i uuid; begin
  i := (create_cart_order('10000000-0000-0000-0000-000000000002', jsonb_build_array(jsonb_build_object('product_id','20000000-0000-0000-0000-000000000001','qty',q)), null, k)).id;
  update orders set payment_status='paid' where id=i; perform fulfill_order(i); return i; end $$;
create temp table o as select pg_temp.buy(1,'a') id; select pg_temp.ok(not exists(select 1 from notices where kind='order'),'لا شيء قبل نهاية المعاملة'); set constraints all immediate; set constraints all deferred;
select pg_temp.ok((select count(*)=1 and bool_and(title='طلب جديد مدفوع' and body='Game Pass، 50.00 ر.س') from notices where user_id='10000000-0000-0000-0000-000000000001'), 'المالك: إشعار واحد');
select pg_temp.ok((select count(*)=1 and bool_and(title='طلبك جاهز' and url='/account/products') from notices where user_id='10000000-0000-0000-0000-000000000002'), 'العميل: طلبك جاهز');
select pg_temp.buy(2,'b'); select pg_temp.ok((select count(*)=1 and bool_and(title='المخزون قرّب يخلص' and body='Game Pass، باقي 1') from notices where kind='stock'), 'عبور حد المخزون ولو قفز فوقه');
select pg_temp.buy(1,'c'); select pg_temp.ok((select count(*)=2 from notices where kind='stock') and exists(select 1 from notices where title='نفد المخزون'), 'النفاد');
set constraints all immediate; set constraints all deferred; update products set allow_backorder=true; delete from notices; create temp table p as select pg_temp.buy(1,'d') id; set constraints all immediate; set constraints all deferred;
select pg_temp.ok(exists(select 1 from notices where title='طلب مدفوع ينتظر كود') and exists(select 1 from notices where title='استلمنا دفعتك'), 'طلب ينتظر كود');
insert into inventory_items (product_id, secret) values ('20000000-0000-0000-0000-000000000001','LATE'); select fulfill_waiting_orders('20000000-0000-0000-0000-000000000001'); set constraints all immediate; set constraints all deferred;
select pg_temp.ok((select count(*)=1 from notices where title='طلبك جاهز') and (select count(*)=1 from notices where kind='order' and user_id='10000000-0000-0000-0000-000000000001'), 'ثم يُسلَّم: للعميل فقط');
update orders set payment_status='refunded' where id=(select id from p); set constraints all immediate; set constraints all deferred; select pg_temp.ok((select count(*)=1 from notices where title='رجّعنا لك مبلغ طلبك'), 'الاسترداد');
select pg_temp.ok(not exists(select 1 from notices where body ~ 'SECRET|LATE' or title ~ 'SECRET|LATE'), 'لا أكواد في الإشعارات');
-- تقييم وعميل جديد وجوائز
delete from notices; insert into product_reviews (product_id,user_id,rating,comment) values ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002',5,'ممتاز');
select pg_temp.ok((select title='تقييم جديد: 5 من 5' and body='Game Pass، ممتاز' from notices), 'تقييم جديد');
insert into auth.users(id,email,raw_user_meta_data) values('10000000-0000-0000-0000-0000000000aa','new@t.co','{"full_name":"نورة"}'); select pg_temp.ok(not exists(select 1 from notices where kind='customer'),'بلا تأكيد البريد لا إشعار');
update auth.users set email_confirmed_at=now() where email='new@t.co'; update auth.users set email_confirmed_at=now() where email='new@t.co'; select pg_temp.ok((select count(*)=1 and bool_and(body='نورة') from notices where kind='customer'),'عميل جديد بعد التأكيد، مرة واحدة');
delete from notices; select pg_temp.act('10000000-0000-0000-0000-000000000002','5.5.5.5'); select lounge_sync(null); update lounge_xp set created_at=created_at-interval '7 days'; select notice_week(); select notice_week();
select pg_temp.ok((select count(*)=1 and bool_and(url='/admin/lounge') from notices),'تذكير الجوائز مرة'); select lounge_award(lounge_week()-7,null);
select pg_temp.ok((select title='فزت بالمركز الأول' and body like '%15\%%' and body not like '%WIN-%' from notices where user_id='10000000-0000-0000-0000-000000000002'),'إشعار الفائز بلا الكود');
-- خطأ في الإشعارات لا يوقف شيئًا
alter table notices rename to notices_x; create temp table z as select pg_temp.buy(1,'e') id; set constraints all immediate; set constraints all deferred; select pg_temp.ok((select payment_status='paid' from orders where id=(select id from z)),'الدفع ينجح ولو تعطلت الإشعارات');
insert into auth.users(email,email_confirmed_at) values('x@t.co',now()); alter table notices_x rename to notices;
-- الجوال
select pg_temp.act('10000000-0000-0000-0000-000000000002','5.5.5.5'); delete from notices;
select pg_temp.fails(format('select push_save(%L,repeat(''a'',87),repeat(''b'',22))',e),'عنوان مرفوض '||e,'push_bad') from unnest(array['https://evil.com/x','http://fcm.googleapis.com/x','https://fcm.googleapis.com.evil.com/x','https://evilpush.apple.com/x','https://localhost/x','https://a@evil.com/fcm.googleapis.com/x']) e;
select push_save('https://web.push.apple.com/'||g,repeat('a',87),repeat('b',22)) from generate_series(1,7) g; select pg_temp.ok((select count(*)=5 from push_subs),'آخر 5 أجهزة');
delete from push_subs; select push_save('https://web.push.apple.com/A',repeat('a',87),repeat('b',22));
insert into notices(user_id,kind,title,url) values('10000000-0000-0000-0000-000000000002','order','t','/'),('10000000-0000-0000-0000-000000000003','order','t','/');
select pg_temp.ok((select count(*)=1 and bool_and(endpoint like '%/A') from push_claim()),'يرسل لأجهزة صاحبه فقط'); select pg_temp.ok((select count(*)=0 from push_claim()),'مرة واحدة');
insert into notices(user_id,kind,title,url) values('10000000-0000-0000-0000-000000000002','reply','t','/'); select pg_temp.ok((select count(*)=0 from push_claim()),'داخل الاستراحة: ينتظر');
update lounge_players set last_seen_at=now()-interval '30 seconds'; select pg_temp.ok((select count(*)=1 from push_claim()),'خرج: يُرسل');
insert into notices(user_id,kind,title,url,read_at) values('10000000-0000-0000-0000-000000000002','order','t','/',now()); select pg_temp.ok((select count(*)=0 from push_claim()),'المقروء لا يُرسل');
select pg_temp.act(null,'1.1.1.1'); select push_save('https://web.push.apple.com/A',repeat('a',87),repeat('b',22),'zz'); select pg_temp.ok(not exists(select 1 from push_subs),'بعد الخروج لا يستقبل الجهاز شيئًا');
select push_save('https://web.push.apple.com/G',repeat('a',87),repeat('b',22),pg_temp.tok(1)); select pg_temp.ok((select player_id=pg_temp.pid(1) from push_subs),'الزائر يشترك برمزه');
-- الصلاحيات
select pg_temp.ok((select array_agg(proname order by proname)='{notices_read,notices_sync,push_drop,push_save}' from pg_proc where (proname like 'notice%' or proname like 'push\_%') and pronamespace='public'::regnamespace and has_function_privilege('anon',oid,'execute')),'4 دوال فقط للمتصفح');
select pg_temp.ok(not exists (select 1 from unnest(array['notices','push_subs','push_keys']) t, unnest(array['anon','authenticated']) r, unnest(array['select','insert','update','delete']) p where has_table_privilege(r,t,p)),'لا وصول مباشر للجداول');
set local role anon; select notices_sync('zz'), notices_read('zz',1), lounge_people(pg_temp.tok(1)); reset role;
select 'NOTICES: ALL PASS';
rollback;
