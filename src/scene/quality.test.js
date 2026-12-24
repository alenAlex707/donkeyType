import assert from 'node:assert/strict';
import test from 'node:test';
import { createFrameMonitor } from './quality.js';

function countDrops(delta, frames) {
  let drops = 0;
  const record = createFrameMonitor(() => drops++);
  for (let i = 0; i < frames; i++) record(delta);
  return drops;
}

test('a smooth display never lowers quality', () => {
  assert.equal(countDrops(1 / 60, 2000), 0);
});

test('sustained slow frames lower quality again only after settling', () => {
  assert.equal(countDrops(1 / 20, 135), 1);
  assert.equal(countDrops(1 / 20, 270), 2);
});

test('gaps from a hidden tab are ignored', () => {
  assert.equal(countDrops(1, 2000), 0);
});
