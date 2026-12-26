import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import * as L from '../src/lib/lounge';
import { CouponInput, LoungeAction } from '../src/lib/schemas';

const sql = readFileSync('supabase/migrations/018_lounge.sql', 'utf8');
const msg = (id: number, o: object = {}) => ({ id, kind: 'chat', body: 'x', ...o }) as L.Msg;
test('المستويات والرتب', () => {
  assert.deepEqual([0, 99, 100, 299, 300, 999, 1000, 4499, 4500].map(L.level), [1, 1, 2, 2, 3, 4, 5, 9, 10]);
  for (let n = 1; n < 60; n++) { assert.equal(L.level(L.levelAt(n)), n); if (n > 1) assert.equal(L.level(L.levelAt(n) - 1), n - 1); }
  assert.deepEqual([1, 4, 5, 9, 10].map((n) => L.rankOf(n).key), ['rookie', 'rookie', 'pro', 'pro', 'legend']);
  assert.deepEqual(L.progress(150), { level: 2, pct: 25, left: 150 });
});
test('دمج الرسائل: جديد، تعديل، حذف، وبلا تغيير = نفس المرجع', () => {
  const a = [msg(1), msg(2)];
  assert.equal(L.mergeMsgs(a, []), a); assert.equal(L.mergeMsgs(a, [msg(2)]), a);
  assert.deepEqual(L.mergeMsgs(a, [msg(3), msg(1, { body: 'y' })]).map((m) => [m.id, m.body]), [[1, 'y'], [2, 'x'], [3, 'x']]);
  assert.deepEqual(L.mergeMsgs(a, [{ id: 2, del: true } as any]).map((m) => m.id), [1]); assert.equal(L.mergeMsgs(a, [{ id: 9, del: true } as any]), a);
  assert.equal(L.mergeMsgs([], Array.from({ length: 200 }, (_, i) => msg(i))).length, 150);
});
test('بداية الأسبوع مطابقة للقاعدة (الأحد بتوقيت الرياض)', () => {
  assert.equal(L.weekStart(Date.parse('2026-12-26T20:59:00Z')), '2026-12-20'); assert.equal(L.weekStart(Date.parse('2026-12-26T21:00:00Z')), '2026-12-27');
  assert.equal(L.weekStart(Date.parse('2026-12-26T21:00:00Z'), 1), '2026-12-20'); assert.equal(L.untilText(90061), '1 يوم 01:01:01'); assert.equal(L.untilText(-5), '00:00:00');
});
test('التحديات والتفاعلات والأخطاء مطابقة للقاعدة', () => {
  const f: Record<string, string> = { chat: 'msgs', quiz: 'correct', play: 'played', win: 'wins' };
  for (const q of L.QUESTS) assert.ok(sql.includes(q.key === 'login' ? `'quest_login', lounge_today()::text, ${q.xp})` : `if d.${f[q.key]} >= ${q.goal} then perform lounge_give(p_player, 'quest_${q.key}', t, ${q.xp})`), q.key);
  assert.ok(sql.includes(`check (emoji in (${L.REACTIONS.map((e) => `'${e}'`).join(', ')}))`)); assert.ok(sql.includes(`o.id::text, ${L.ORDER_XP},`));
  const generic = L.loungeError('nope');
  for (const [, e] of sql.matchAll(/raise exception '(lounge_\w+)'/g)) if (e !== 'lounge_token') assert.notEqual(L.loungeError(e), generic, e);
});
test('رمز الزائر: يُحفظ ويُعاد استخدامه، والتالف يُستبدل', () => {
  const m = new Map<string, string>(), st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  const t = L.guestToken(st); assert.match(t, /^[A-Za-z0-9_-]{32,80}$/); assert.equal(L.guestToken(st), t);
  m.set('bakt_lounge', '<x>'); assert.notEqual(L.guestToken(st), '<x>');
  assert.match(L.guestToken({ getItem() { throw 1; }, setItem() { throw 1; } }), /^[a-f0-9]{48}$/);
});
test('كل سؤال: 4 خيارات مختلفة ولا تكرار', () => {
  const rows = [...sql.matchAll(/^\('(.+?)', array\[(.+)\]\)[,\n]/gm)];
  assert.ok(rows.length >= 55, String(rows.length)); assert.equal(new Set(rows.map((r) => r[1])).size, rows.length);
  for (const r of rows) { const o = r[2].slice(1, -1).split("','"); assert.equal(new Set(o).size, 4, r[1]); }
});
test('الكوبون: مبلغ أو نسبة وليس الاثنين', () => {
  const ok = (x: object) => CouponInput.safeParse({ code: 'SAVE10', ...x }).success;
  assert.ok(ok({ amount_halalas: 1000 }) && ok({ percent: 15 }));
  for (const x of [{}, { amount_halalas: 1000, percent: 5 }, { percent: 0 }, { percent: 91 }, { percent: 1.5 }, { percent: 5, user_id: 'x' }]) assert.ok(!ok(x), JSON.stringify(x));
  assert.ok(!LoungeAction.safeParse({ action: 'award', week: '2026-1-1' }).success && !LoungeAction.safeParse({ action: 'award', week: '2026-12-20', percent: 90 }).success);
});
test('زر واتساب العائم حُذف، والموجود: حسابي وأسفل الموقع', () => {
  assert.deepEqual(globSync('src/**/*.tsx').filter((f) => readFileSync(f, 'utf8').includes('wa.me/')).map((f) => f.replace(/\\/g, '/')).sort().filter((f) => /layout|account|Footer|WhatsApp/.test(f)), ['src/app/account/page.tsx', 'src/components/Footer.tsx']);
});
