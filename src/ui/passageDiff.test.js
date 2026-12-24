import assert from 'node:assert/strict';
import test from 'node:test';
import { changedRange } from './passageDiff.js';

test('typing and deleting touch only the letters that changed', () => {
  assert.deepEqual(changedRange(['c'], ['c', 'a']), { start: 1, end: 2 });
  assert.deepEqual(changedRange(['c', 'a', 't'], ['c']), { start: 1, end: 3 });
});

test('a letter replaced between frames is still redrawn', () => {
  assert.deepEqual(changedRange(['c', 'x'], ['c', 'a']), { start: 1, end: 2 });
});

test('identical input has an empty range', () => {
  assert.deepEqual(changedRange(['c', 'a'], ['c', 'a']), { start: 2, end: 2 });
});
