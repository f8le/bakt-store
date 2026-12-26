import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tracksNav } from '../src/lib/pending-nav';
test('tracksNav: التبويبات فقط، ولا انتظار حين لا يتغير المسار', () => {
  assert.equal(tracksNav('/', '/products'), true);
  assert.equal(tracksNav('/login', '/cart'), true);
  assert.equal(tracksNav('/products', '/products'), false);
  assert.equal(tracksNav('/login', '/account'), false);
  assert.equal(tracksNav('/', '/faq'), false);
});
