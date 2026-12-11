import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LIMITS, allowRequest, limiterFor } from '../src/lib/rate-limit';

test('limiterFor: كل مسار يأخذ حده الصحيح', () => {
  assert.equal(limiterFor('POST', '/api/cart/quote'), 'RL_COUPON');
  assert.equal(limiterFor('POST', '/api/checkout'), 'RL_CHECKOUT');
  for (const [m, p] of [['POST', '/api/admin/products'], ['PATCH', '/api/admin/coupons/x'], ['DELETE', '/api/admin/reviews/x']]) assert.equal(limiterFor(m, p), 'RL_ADMIN', p);
  for (const p of ['/api/me/cart', '/api/me/wishlist', '/api/me/reviews']) assert.equal(limiterFor('POST', p), 'RL_WRITE', p);
  assert.equal(limiterFor('GET', '/api/products/by-ids'), 'RL_READ');
});
test('limiterFor: Webhook الدفع والصفحات العادية بلا حد', () => {
  assert.equal(limiterFor('POST', '/api/webhooks/moyasar'), null);
  for (const p of ['/', '/products', '/admin', '/cart']) assert.equal(limiterFor('GET', p), null, p);
});
test('الحدود في الكود تطابق wrangler.jsonc', () => {
  const cfg = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  for (const [name, { limit, period }] of Object.entries(LIMITS))
    assert.match(cfg, new RegExp(`"name": "${name}".*"limit": ${limit}, "period": ${period}`), name);
});
test('allowRequest: خارج Cloudflare (لا ربط) يسمح ولا يرمي', async () => {
  assert.equal(await allowRequest('RL_COUPON', '1.2.3.4'), true);
});
