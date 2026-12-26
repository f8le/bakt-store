import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guideReady, linkify, readGuide, readSocials, socialUrl } from '../src/lib/store-content';
import { SettingsInput } from '../src/lib/schemas';

test('socialUrl: اسم الحساب أو رابطه، ومن المنصة نفسها فقط', () => {
  assert.equal(socialUrl('instagram', '@bakt.store'), 'https://www.instagram.com/bakt.store');
  assert.equal(socialUrl('tiktok', 'bakt'), 'https://www.tiktok.com/@bakt');
  assert.equal(socialUrl('x', 'twitter.com/bakt?s=21'), 'https://twitter.com/bakt');
  assert.equal(socialUrl('telegram', 'http://t.me/bakt'), 'https://t.me/bakt');
  for (const v of ['javascript:alert(1)', 'https://evil.com/bakt', 'https://x.com.evil.com/a', 'https://x.com@evil.com/a', 'https://x.com/', 'x.com', 'a b']) assert.equal(socialUrl('x', v), null, v);
});
test('readSocials وreadGuide: بيانات فارغة أو تالفة لا تكسر الصفحة', () => {
  for (const v of [null, undefined, 'x', [], { x: 5 }, { x: 'javascript:alert(1)' }]) assert.deepEqual(readSocials(v), []);
  assert.equal(readSocials({ x: 'https://x.com/bakt' })[0].url, 'https://x.com/bakt');
  for (const v of [null, 'x', { steps: 'x' }, { steps: [null, 5, {}] }]) assert.equal(guideReady(readGuide(v)), false);
  assert.equal(guideReady(readGuide({ steps: [{ title: 'أ' }] })), true);
});
test('linkify: الرابط وحده قابل للضغط وعلامات الترقيم خارجه', () => {
  assert.deepEqual(linkify('ادخل https://redeem.microsoft.com، ثم'), [{ text: 'ادخل ', href: null }, { text: 'https://redeem.microsoft.com', href: 'https://redeem.microsoft.com' }, { text: '،', href: null }, { text: ' ثم', href: null }]);
  assert.deepEqual(linkify('javascript:alert(1)').map((t) => t.href), [null]);
});
test('SettingsInput: التواصل والوثيقة والشرح', () => {
  assert.deepEqual({ ...SettingsInput.parse({ socials: { x: '@bakt', instagram: '' } }).socials }, { x: 'https://x.com/bakt', instagram: undefined });
  assert.throws(() => SettingsInput.parse({ socials: { x: 'https://evil.com/a' } }));
  assert.throws(() => SettingsInput.parse({ freelance_doc: '<b>' }));
  const g = { title: 'ت', intro: '', note: '', product_ids: [], steps: [{ title: 'أ', body: ' ب\r\nج ' }] };
  assert.equal(SettingsInput.parse({ guide: g }).guide!.steps[0].body, 'ب\nج');
  assert.throws(() => SettingsInput.parse({ guide: { ...g, steps: Array(16).fill(g.steps[0]) } }));
  assert.throws(() => SettingsInput.parse({ guide: { ...g, product_ids: ['x'] } }));
});
