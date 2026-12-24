import assert from 'node:assert/strict';
import test from 'node:test';
import { smoothTowards, springTowards } from './smoothing.js';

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

test('the spring settles without overshooting or depending on frame rate', () => {
  let state = { position: 0, velocity: 0 };
  for (let i = 0; i < 240; i++) {
    state = springTowards(state, 1, 7, 1 / 60);
    assert(state.position > 0 && state.position < 1);
  }
  assert(1 - state.position < 0.0001);

  const start = { position: 0.1, velocity: 0.3 };
  const whole = springTowards(start, 0.9, 7, 0.2);
  const halves = springTowards(springTowards(start, 0.9, 7, 0.1), 0.9, 7, 0.1);
  assert(Math.abs(whole.position - halves.position) < 1e-12);
  assert(Math.abs(whole.velocity - halves.velocity) < 1e-12);
});

test('the spring keeps moving between separate keystrokes', () => {
  // Five keys a second should read as one steady drive, not five small lunges.
  let state = { position: 0, velocity: 0 };
  const speeds = [];
  for (let frame = 0; frame < 300; frame++) {
    state = springTowards(state, Math.floor(frame / 12) * 0.01, 7, 1 / 60);
    if (frame > 180) speeds.push(state.velocity);
  }
  assert(Math.min(...speeds) > Math.max(...speeds) * 0.6);
});
