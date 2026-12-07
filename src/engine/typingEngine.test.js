import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  createEngine,
  getAccuracy,
  getCharStatus,
  getNetWpm,
  getProgress,
  getRawWpm,
  handleKey,
} from './typingEngine.js';

const vectors = JSON.parse(readFileSync(new URL('../../shared/engine-vectors.json', import.meta.url), 'utf8'));

for (const { name, text, events, expected } of vectors) {
  test(`shared engine vector: ${name}`, () => {
    const state = events.reduce(
      (current, { key, timestamp }) => handleKey(current, key, timestamp),
      createEngine(text),
    );
    assert.deepEqual({
      cursor: state.cursor,
      typed: state.typed.join(''),
      finished: state.finished,
      progress: getProgress(state),
      totalKeystrokes: state.totalKeystrokes,
      correctKeystrokes: state.correctKeystrokes,
    }, expected);
  });
}

test('correcting a typo restores progress but keeps the typo in accuracy and replay', () => {
  const keys = ['c', 'a', 'x', 'Backspace', 't', 's'];
  const log = keys.map((key, index) => ({ key, timestamp: index * 250 }));
  const state = log.reduce(
    (current, { key, timestamp }) => handleKey(current, key, timestamp),
    createEngine('cats'),
  );

  assert.equal(state.finished, true);
  assert.equal(state.finishTime, 1250);
  assert.equal(state.cursor, 4);
  assert.deepEqual(state.typed, ['c', 'a', 't', 's']);
  assert.equal(getProgress(state), 1);
  assert.equal(state.correctKeystrokes, 4);
  assert.equal(state.totalKeystrokes, 5);
  assert.equal(getAccuracy(state), 4 / 5);
  assert.deepEqual(state.log, log);
});

test('correcting the last character finishes the passage', () => {
  const keys = ['c', 'a', 'x', 'Backspace', 't'];
  const state = keys.reduce((current, key, index) => handleKey(current, key, index), createEngine('cat'));

  assert.equal(state.finished, true);
  assert.equal(state.finishTime, 4);
  assert.equal(getProgress(state), 1);
  assert.equal(getAccuracy(state), 3 / 4);
  assert.deepEqual(state.log.map(({ key }) => key), keys);
});

test('a full passage with a typo accepts only Backspace', () => {
  const state = ['c', 'a', 'x'].reduce(
    (current, key, index) => handleKey(current, key, index),
    createEngine('cat'),
  );

  assert.equal(state.cursor, 3);
  assert.equal(state.finished, false);
  assert.equal(state.finishTime, null);
  assert.equal(getProgress(state), 2 / 3);
  assert.equal(getAccuracy(state), 2 / 3);
  assert.strictEqual(handleKey(state, 't', 3), state);
  assert.equal(handleKey(state, 'Backspace', 3).cursor, 2);
});

test('Backspace at cursor zero and non-printable keys leave state untouched', () => {
  const state = createEngine('cat');
  for (const key of ['Backspace', 'Shift', 'Tab', 'ArrowLeft', '\n']) {
    assert.strictEqual(handleKey(state, key, 100), state);
  }
  assert.equal(state.startTime, null);
  assert.equal(getAccuracy(state), 1);
});

test('keys after a completed passage are ignored', () => {
  const state = handleKey(createEngine('c'), 'c', 0);
  assert.strictEqual(handleKey(state, 'Backspace', 100), state);
  assert.strictEqual(handleKey(state, 'x', 200), state);
});

test('character statuses and Backspace do not mutate previous states', () => {
  const initial = createEngine('cat');
  Object.freeze(initial.typed);
  Object.freeze(initial.log);
  Object.freeze(initial);
  const correct = handleKey(initial, 'c', 0);
  const wrong = handleKey(correct, 'x', 100);
  const deleted = handleKey(wrong, 'Backspace', 200);

  assert.equal(getCharStatus(initial, 0), 'pending');
  assert.equal(getCharStatus(correct, 0), 'correct');
  assert.equal(getCharStatus(wrong, 1), 'wrong');
  assert.equal(getCharStatus(deleted, 1), 'pending');
  assert.deepEqual(wrong.typed, ['c', 'x']);
  assert.equal(deleted.cursor, 1);
});

test('WPM starts at zero and freezes at the finish time', () => {
  const initial = createEngine('a'.repeat(50));
  assert.equal(getNetWpm(initial, 60_000), 0);
  assert.equal(getRawWpm(initial, 60_000), 0);

  const started = handleKey(initial, 'a', 0);
  assert.equal(getNetWpm(started, 0), 0);
  assert.equal(getRawWpm(started, 0), 0);
  assert.equal(started.startTime, 0);

  const finished = Array.from({ length: 49 }, (_, index) => (index + 1) * 60_000 / 49)
    .reduce((state, timestamp) => handleKey(state, 'a', timestamp), started);
  assert.equal(getNetWpm(finished, 120_000), 10);
  assert.equal(getRawWpm(finished, 120_000), 10);
});

test('raw WPM includes wrong characters that are still in the passage', () => {
  const started = handleKey(createEngine('cat'), 'c', 0);
  const state = handleKey(started, 'x', 20_000);
  assert.equal(getNetWpm(state, 60_000), 0.2);
  assert.equal(getRawWpm(state, 60_000), 0.4);
});

test('replaying accepted key events produces an identical final state', () => {
  const events = ['c', 'x', 'Backspace', 'a', 't'].map((key, index) => ({ key, timestamp: index * 100 }));
  const replay = (log) => log.reduce(
    (current, { key, timestamp }) => handleKey(current, key, timestamp),
    createEngine('cat'),
  );

  const finalState = replay(events);
  assert.deepEqual(replay(finalState.log), finalState);
});
