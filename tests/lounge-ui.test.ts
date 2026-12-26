import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/lib/lounge';
import { SOUNDS } from '../src/lib/sound';

const at = new Date(2026, 11, 26, 20, 0).getTime(), min = 60_000;
const msg = (id: number, by: string, t: number, x: Partial<L.Msg> = {}): L.Msg => ({ id, kind: 'chat', body: 'x', at: t, by, name: by, xp: 0, avatar: null, badge: null, re: null, my: null, match: null, re_to: null, ...x });
const match = (status: L.Match['status']) => ({ kind: 'challenge' as const, match: { id: 'm', game: 'xo' as const, status, p2: 'b', winner: null, to: null, to_id: null } });

test('الشات: المجموعات والأيام وإخفاء الملغي', () => {
  const r = L.chatRows([msg(1, 'a', at - 1440 * min), msg(2, 'a', at), msg(3, 'a', at + min), msg(4, 'a', at + 2 * min, match('cancelled')), msg(5, 'a', at + 2 * min), msg(6, 'b', at + 3 * min), msg(7, 'b', at + 4 * min, match('done')), msg(8, 'b', at + 5 * min), msg(9, 'b', at + 11 * min)], at + 12 * min);
  assert.deepEqual(r.map((x) => [x.m.id, x.first, x.last, x.day]), [[1, true, true, 'أمس'], [2, true, false, 'اليوم'], [3, false, false, null], [5, false, true, null], [6, true, true, null], [7, true, true, null], [8, true, true, null], [9, true, true, null]]);
  assert.deepEqual(L.chatRows([]), []);
});
test('الصدارة: يحتفل مرة عند الصعود فقط', () => {
  const now = (rank: number, week = 'w1', id = 'a') => ({ id, week, rank });
  assert.ok(L.risen(null, now(3))); assert.ok(L.risen(now(3), now(1))); assert.ok(L.risen(now(99), now(2))); assert.ok(L.risen(now(1, 'w0'), now(1))); assert.ok(L.risen(now(1, 'w1', 'b'), now(1)));
  for (const [o, n] of [[1, 1], [1, 2], [5, 4], [99, 99]]) assert.ok(!L.risen(now(o), now(n)));
});
test('الأصوات: قصيرة وهادية', () => {
  for (const [k, s] of Object.entries(SOUNDS)) { assert.ok(Math.max(...s.notes.map(([, a, d]) => a + d)) <= 2, k); assert.ok(s.vol <= .25 && s.notes.every(([f]) => f > 200 && f < 1600), k); }
});
