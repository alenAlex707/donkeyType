import assert from 'node:assert/strict';
import test from 'node:test';
import { createClockSync, createTrack, pushSnapshot, sampleAt, serverNow, updateClockSync } from './interpolation.js';

function exampleTrack() {
  const track = createTrack();
  pushSnapshot(track, 1000, 0.20);
  pushSnapshot(track, 1050, 0.22);
  pushSnapshot(track, 1100, 0.26);
  return track;
}

test('interpolates between the bracketing snapshots', () => {
  assert(Math.abs(sampleAt(exampleTrack(), 1080) - 0.244) < 1e-12);
});

test('clamps outside the buffer and returns zero when empty', () => {
  const track = exampleTrack();
  assert.equal(sampleAt(track, 500), 0.20);
  assert.equal(sampleAt(track, 1050), 0.22);
  assert.equal(sampleAt(track, 1500), 0.26);
  assert.equal(sampleAt(createTrack(), 1000), 0);
});

test('ignores out-of-order and duplicate timestamps', () => {
  const track = exampleTrack();
  pushSnapshot(track, 1075, 0.9);
  pushSnapshot(track, 1100, 0.8);
  assert.deepEqual(track, exampleTrack());
});

test('retains only the last two seconds of snapshots', () => {
  const track = exampleTrack();
  pushSnapshot(track, 3100, 0.85);
  assert.deepEqual(track, [{ t: 1100, progress: 0.26 }, { t: 3100, progress: 0.85 }]);
});

test('first clock sync sample initializes the offset and later samples converge', () => {
  const sync = createClockSync();
  assert.equal(serverNow(sync, 5000), 0);
  updateClockSync(sync, 5000, 1000);
  assert.equal(serverNow(sync, 5125), 1125);
  updateClockSync(sync, 5150, 1050);
  assert.equal(sync.offset, 4010);
  for (let i = 0; i < 100; i++) updateClockSync(sync, 5200 + i * 50, 1100 + i * 50);
  assert(Math.abs(sync.offset - 4100) < 0.01);
});
