import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTimeline, isBetterRun, progressAt } from './replay.js';

const log = [
  { key: 'c', timestamp: 1500 },
  { key: 'a', timestamp: 1600 },
  { key: 'x', timestamp: 1700 },
  { key: 'Backspace', timestamp: 1900 },
  { key: 't', timestamp: 2100 },
];

test('timeline replays progress relative to the first keystroke', () => {
  const timeline = buildTimeline('cat', log);
  assert.deepEqual(timeline, [
    { time: 0, progress: 0 },
    { time: 0, progress: 1 / 3 },
    { time: 100, progress: 2 / 3 },
    { time: 200, progress: 2 / 3 },
    { time: 400, progress: 2 / 3 },
    { time: 600, progress: 1 },
  ]);
  assert.deepEqual(buildTimeline('cat', log), timeline);
  assert.equal(timeline.at(-1).progress, 1);
});

test('progress lookup holds the last point through ties and between events', () => {
  const timeline = buildTimeline('cat', log);
  assert.equal(progressAt(timeline, -1), 0);
  assert.equal(progressAt(timeline, 0), 1 / 3);
  assert.equal(progressAt(timeline, 99), 1 / 3);
  assert.equal(progressAt(timeline, 100), 2 / 3);
  assert.equal(progressAt(timeline, 599), 2 / 3);
  assert.equal(progressAt(timeline, 600), 1);
  assert.equal(progressAt(timeline, 1000), 1);
  assert.equal(progressAt([], 1000), 0);
  assert.deepEqual(buildTimeline('cat', []), [{ time: 0, progress: 0 }]);
});

test('deleting a correct character moves the ghost backward', () => {
  const timeline = buildTimeline('cat', [log[0], log[1], log[3]]);
  assert.equal(progressAt(timeline, 399), 2 / 3);
  assert.equal(progressAt(timeline, 400), 1 / 3);
});

test('a first or strictly faster run replaces the best', () => {
  const run = { text: 'cat', log, duration: 600, netWpm: 60 };
  assert.equal(isBetterRun(null, run), true);
  assert.equal(isBetterRun(run, { ...run, duration: 599 }), true);
  assert.equal(isBetterRun(run, { ...run, netWpm: 100 }), false);
  assert.equal(isBetterRun(run, { ...run, duration: 601 }), false);
});
