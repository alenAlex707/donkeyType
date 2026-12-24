import assert from 'node:assert/strict';
import test from 'node:test';
import { advanceNitro, chargeTimeMs, createNitro, getNitroCharge, pauseLimitMs } from './nitro.js';
import { createEngine, handleKey } from './typingEngine.js';

function type(events) {
  let state = createEngine('a'.repeat(100));
  let nitro = createNitro();
  for (const [key, timestamp] of events) {
    const next = handleKey(state, key, timestamp);
    nitro = advanceNitro(nitro, state, next, timestamp);
    state = next;
  }
  return nitro;
}

const clean = Array.from({ length: 13 }, (_, index) => ['a', 1000 + index * 500]);

test('clean typing charges steadily and then fires', () => {
  const nitro = type(clean);
  assert.equal(getNitroCharge(nitro, 1000 + chargeTimeMs / 2), 0.5);
  assert.equal(getNitroCharge(nitro, 1000 + chargeTimeMs), 1);
  assert.equal(getNitroCharge(createNitro(), 5000), 0);
});

test('a typo cuts nitro and charging restarts at the next correct key', () => {
  assert.equal(getNitroCharge(type([...clean, ['x', 7100]]), 7100), 0);
  const restarted = type([...clean, ['x', 7100], ['Backspace', 7200], ['a', 7300]]);
  assert.equal(getNitroCharge(restarted, 7300), 0);
  assert.equal(getNitroCharge(restarted, 7900), 0.1);
});

test('a pause ends nitro, and typing again starts from zero', () => {
  const nitro = type(clean);
  assert.equal(getNitroCharge(nitro, 7000 + pauseLimitMs), 1);
  assert.equal(getNitroCharge(nitro, 7001 + pauseLimitMs), 0);
  assert.equal(getNitroCharge(type([...clean, ['a', 9000]]), 9000), 0);
});

test('deleting does not extend a clean run', () => {
  const nitro = type([...clean, ['Backspace', 8000]]);
  assert.equal(nitro.lastKeyTime, 7000);
  assert.equal(getNitroCharge(nitro, 8501), 0);
});

test('a frame timestamp from just before the key cannot make charge negative', () => {
  assert.equal(getNitroCharge(type([['a', 1000]]), 995), 0);
});
