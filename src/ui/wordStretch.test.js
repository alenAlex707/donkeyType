import assert from 'node:assert/strict';
import test from 'node:test';
import { stretchWords } from './wordStretch.js';

const words = (...scales) => scales.map((scale, index) => ({ left: index * 100, width: 100, scale }));

test('words at normal size stay where they are', () => {
  assert.deepEqual(stretchWords(words(1, 1, 1), 150), { shifts: [0, 0, 0], point: 150 });
});

test('a bigger word pushes only the words after it', () => {
  assert.deepEqual(stretchWords(words(1, 1.5, 1), 100), { shifts: [0, 0, 50], point: 100 });
});

test('a point inside a bigger word moves with its letters', () => {
  assert.equal(stretchWords(words(1, 1.5, 1), 150).point, 175);
});

test('a word still shrinking keeps pushing the next one', () => {
  assert.deepEqual(stretchWords(words(1.25, 1.5, 1), 150), { shifts: [0, 25, 75], point: 200 });
});
