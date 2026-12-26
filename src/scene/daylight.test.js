import assert from 'node:assert/strict';
import test from 'node:test';
import { daylightAt, hourOf } from './daylight.js';

test('the light changes gradually from sunrise to evening', () => {
  const step = 0.05;
  for (let hour = 6.5; hour < 24; hour += step) {
    const now = daylightAt(hour);
    const next = daylightAt(hour + step);
    assert(now.direction.angleTo(next.direction) < 0.1, `sun jumps at ${hour}`);
    assert(Math.abs(now.lightPower - next.lightPower) < 0.1, `brightness jumps at ${hour}`);
    assert(now.direction.y > 0.3, `light is below the hills at ${hour}`);
  }
});

test('evening lasts until sunrise, so it is never night', () => {
  const evening = daylightAt(18);
  for (const hour of [19.5, 21, 23.99, 0, 3, 6.4]) assert.deepEqual(daylightAt(hour), evening);
  assert.notDeepEqual(daylightAt(6.5), evening);
});

test('the lamps are off at noon and on in the evening', () => {
  assert.equal(daylightAt(12).lamps, 0);
  assert(daylightAt(18).lamps > 0);
});

test('the hour comes from the local clock', () => {
  assert.equal(hourOf(new Date(2026, 0, 1, 18, 30)), 18.5);
});
