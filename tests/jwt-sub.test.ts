import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unverifiedSub } from '../src/lib/jwt-sub';
const tok = (p: unknown) => `h.${Buffer.from(JSON.stringify(p)).toString('base64url')}.s`;
test('unverifiedSub: معرّف صالح فقط، وغيره null', () => {
  const id = 'cccccccc-0000-0000-0000-000000000003';
  assert.equal(unverifiedSub(tok({ sub: id })), id);
  for (const t of [undefined, '', 'fake.jwt.token', tok({}), tok({ sub: 5 }), tok({ sub: 'x,or(1)' })]) assert.equal(unverifiedSub(t), null);
});
