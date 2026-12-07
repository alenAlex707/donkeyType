import assert from 'node:assert/strict';
import test from 'node:test';
import { smoothTowards } from './smoothing.js';

test('each step converges toward the target', () => {
  let current = 0;
  for (let i = 0; i < 60; i++) {
    const next = smoothTowards(current, 1, 5, 1 / 60);
    assert(next > current);
    current = next;
  }
  assert(1 - current < 0.01);
});

test('even a long frame never overshoots in either direction', () => {
  for (const delta of [0, 1 / 60, 1, 100]) {
    const increasing = smoothTowards(0, 1, 5, delta);
    const decreasing = smoothTowards(1, 0, 5, delta);
    assert(increasing >= 0 && increasing <= 1);
    assert(decreasing >= 0 && decreasing <= 1);
  }
});

test('two half steps match one full step', () => {
  const delta = 0.2;
  const oneStep = smoothTowards(0.1, 0.9, 4, delta);
  const firstHalf = smoothTowards(0.1, 0.9, 4, delta / 2);
  const twoSteps = smoothTowards(firstHalf, 0.9, 4, delta / 2);
  assert(Math.abs(oneStep - twoSteps) < 1e-12);
});
