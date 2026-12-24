import assert from 'node:assert/strict';
import test from 'node:test';
import { changedRange, wordAt } from './passageDiff.js';

test('typing and deleting touch only the letters that changed', () => {
  assert.deepEqual(changedRange(['c'], ['c', 'a']), { start: 1, end: 2 });
  assert.deepEqual(changedRange(['c', 'a', 't'], ['c']), { start: 1, end: 3 });
});

test('a letter replaced between frames is still redrawn', () => {
  assert.deepEqual(changedRange(['c', 'x'], ['c', 'a']), { start: 1, end: 2 });
});

test('the active word surrounds the cursor and is empty on a space', () => {
  assert.deepEqual(wordAt('the red car', 5), { start: 4, end: 7 });
  assert.deepEqual(wordAt('the red car', 0), { start: 0, end: 3 });
  assert.deepEqual(wordAt('the red car', 3), { start: 3, end: 3 });
  assert.deepEqual(wordAt('the red car', 11), { start: 8, end: 11 });
});

test('identical input has an empty range', () => {
  assert.deepEqual(changedRange(['c', 'a'], ['c', 'a']), { start: 2, end: 2 });
});
