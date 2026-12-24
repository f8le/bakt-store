import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextDir } from '../src/lib/rail';

test('nextDir: يتقدم ثم يرتد من الطرفين، ولا يتحرك صف يتسع للشاشة', () => {
  assert.equal(nextDir({ x: 0, max: 500, dir: -1 }), 1);
  assert.equal(nextDir({ x: 250, max: 500, dir: 1 }), 1);
  assert.equal(nextDir({ x: 498, max: 500, dir: 1 }), -1);
  assert.equal(nextDir({ x: 250, max: 500, dir: -1 }), -1);
  assert.equal(nextDir({ x: 0, max: 0, dir: 1 }), null);
});
