import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as N from '../src/lib/notices';
import * as L from '../src/lib/lounge';
import { ICONS } from '../src/lib/icons';
import { b64u, encrypt, newVapid, sendPush, unb64u, vapidHeader } from '../src/lib/webpush';

const sql = readFileSync('supabase/migrations/019_notices.sql', 'utf8');
const RFC = { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' };
test('التشفير يطابق مثال RFC 8291 حرفيًا', async () => {
  const pub = unb64u('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'), jwk = { kty: 'EC', crv: 'P-256', x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33)) };
  const ec = { name: 'ECDH', namedCurve: 'P-256' };
  const keys = { publicKey: await crypto.subtle.importKey('jwk', jwk, ec, true, []), privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, ec, true, ['deriveBits']) };
  const out = await encrypt({ endpoint: 'x', ...RFC }, 'When I grow up, I want to be a watermelon', { keys, salt: unb64u('DGv6ra1nlYgDCS1FRnbzlw') });
  assert.equal(b64u(out), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
test('توقيع VAPID صحيح ولخدمة الإشعارات نفسها', async () => {
  const v = await newVapid(), h = await vapidHeader('https://web.push.apple.com/abc', v, 'https://s.co', 1_000_000);
  const [, a, b, s, k] = h.match(/^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/)!;
  assert.equal(k, v.public_key); assert.equal(unb64u(k).length, 65);
  assert.deepEqual(JSON.parse(Buffer.from(b, 'base64url').toString()), { aud: 'https://web.push.apple.com', exp: 1000 + 43200, sub: 'https://s.co' });
  const key = await crypto.subtle.importKey('raw', unb64u(k), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, unb64u(s), new TextEncoder().encode(`${a}.${b}`)));
});
test('الإرسال: الجهاز الملغى يُحذف، والخطأ لا يُرمى', async (t) => {
  const v = await newVapid(), sub = { endpoint: 'https://web.push.apple.com/x', ...RFC }; let init: any;
  const reply = (status: number) => t.mock.method(globalThis, 'fetch', async (_: any, i: any) => { init = i; return new Response(null, { status }); }); t.mock.method(console, 'error', () => {});
  for (const [st, want] of [[201, 'ok'], [410, 'gone'], [404, 'gone'], [403, 'fail'], [500, 'fail']] as const) { reply(st); assert.equal(await sendPush(sub, { title: 'سر' }, v, { subject: 'https://s.co', ttl: 60 }), want); }
  assert.equal(init.headers.TTL, '60'); assert.equal(init.headers['Content-Encoding'], 'aes128gcm'); assert.ok(!Buffer.from(init.body).toString().includes('سر'));
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('net'); }); assert.equal(await sendPush(sub, {}, v, { subject: 'https://s.co', ttl: 1 }), 'fail');
});
test('حالة إشعارات الجهاز', () => {
  const e = { ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)', touch: 5, standalone: false, push: false, subscribed: false };
  assert.equal(N.pushState(e), 'install'); assert.equal(N.pushState({ ...e, standalone: true }), 'unsupported');
  assert.equal(N.pushState({ ...e, ua: 'Macintosh', touch: 5 }), 'install'); assert.equal(N.pushState({ ...e, ua: 'Macintosh', touch: 0 }), 'unsupported');
  const p = { ...e, standalone: true, push: true };
  assert.equal(N.pushState({ ...p, permission: 'default' }), 'off'); assert.equal(N.pushState({ ...p, permission: 'denied', subscribed: true }), 'denied');
  assert.equal(N.pushState({ ...p, permission: 'granted' }), 'off'); assert.equal(N.pushState({ ...p, permission: 'granted', subscribed: true }), 'on');
});
test('لا نكرر ما يراه داخل الاستراحة', () => {
  assert.ok(N.loungeShows('reply', 'chat') && N.loungeShows('challenge', 'games') && N.loungeShows('match', 'board'));
  assert.ok(!N.loungeShows('reply', 'games') && !N.loungeShows('reply') && !N.loungeShows('challenge') && !N.loungeShows('order', 'chat'));
});
test('الوقت', () => { const n = Date.parse('2026-12-26T12:00:00Z'); assert.deepEqual([10e3, 5 * 60e3, 3 * 3600e3, 2 * 86400e3].map((x) => N.agoText(n - x, n)), ['الآن', 'قبل 5 د', 'قبل 3 س', 'قبل 2 ي']); });
test('الثوابت مطابقة للقاعدة', () => {
  assert.ok(sql.includes(`check (kind in (${Object.keys(N.NOTICE_ICONS).map((k) => `'${k}'`).join(', ')}))`)); for (const i of Object.values(N.NOTICE_ICONS)) assert.ok(i in ICONS, i);
  assert.ok(sql.includes(`check (game in (${L.DUELS.map((g) => `'${g}'`).join(', ')}))`)); for (const g of L.DUELS) assert.ok(sql.includes(`when '${g}' then '${L.GAMES[g].name}'`), g);
  const win: Record<string, number> = { mem: 25, rps: 20, math: 20 }; for (const g of L.DUELS) assert.ok(L.GAMES[g].xp.includes(` ${win[g] ?? 30} XP`) || L.GAMES[g].xp.includes(`${win[g] ?? 30} XP`), g);
  assert.equal(L.FACES.length, 8); const generic = L.loungeError('nope');
  for (const [, e] of sql.matchAll(/raise exception '(lounge_\w+)'/g)) if (e !== 'lounge_token') assert.notEqual(L.loungeError(e), generic, e);
});
test('خطوط المربعات: 24 خطًا مختلفًا، وكل مربع بأضلاعه الأربعة كما في القاعدة', () => {
  assert.equal(new Set(Array.from({ length: 24 }, (_, i) => JSON.stringify(L.boxLine(i)))).size, 24);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++)
    assert.deepEqual([r * 3 + c, r * 3 + c + 3, r * 4 + c + 12, r * 4 + c + 13].map(L.boxLine), [{ r, c, h: true }, { r: r + 1, c, h: true }, { r, c, h: false }, { r, c: c + 1, h: false }]);
});
test('عامل الإشعارات لا يعترض الطلبات ولا يفتح مواقع خارجية', () => {
  const sw = readFileSync('public/sw.js', 'utf8'); assert.ok(!/addEventListener\('fetch'/.test(sw)); assert.ok(sw.includes('url.origin !== self.location.origin'));
});
