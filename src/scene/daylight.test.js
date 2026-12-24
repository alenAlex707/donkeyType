import assert from 'node:assert/strict';
import test from 'node:test';
import { daylightAt, hourOf } from './daylight.js';

test('the light changes gradually all day, including across midnight', () => {
  const step = 0.05;
  for (let hour = 0; hour < 24; hour += step) {
    const now = daylightAt(hour);
    const next = daylightAt(hour + step);
    assert(now.direction.angleTo(next.direction) < 0.1, `sun jumps at ${hour}`);
    assert(Math.abs(now.lightPower - next.lightPower) < 0.1, `brightness jumps at ${hour}`);
    assert(now.direction.y > 0.3, `light is below the hills at ${hour}`);
  }
});

test('noon is bright with the lamps off, and midnight has stars and lamps', () => {
  const noon = daylightAt(12);
  const midnight = daylightAt(0);
  assert(noon.lightPower > midnight.lightPower);
  assert.equal(noon.lamps, 0);
  assert.equal(noon.stars, 0);
  assert.equal(midnight.lamps, 1);
  assert.equal(midnight.stars, 1);
});

test('the hour comes from the local clock', () => {
  assert.equal(hourOf(new Date(2026, 0, 1, 18, 30)), 18.5);
});
