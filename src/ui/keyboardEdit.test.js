import assert from 'node:assert/strict';
import test from 'node:test';
import { keyFromEdit } from './keyboardEdit.js';

const cases = [
  ['a new letter', 'hel', 'hell', 'l'],
  ['a space', 'hello', 'hello ', ' '],
  ['a deleted letter', 'hell', 'hel', 'Backspace'],
  ['a deleted word', 'the cat', 'the ', 'Ctrl+Backspace'],
  ['no change', 'hel', 'hel', null],
  ['autocorrect on space keeps only the space', 'teh', 'the ', ' '],
  ['a swiped word is ignored', 'the ', 'the cat', null],
  ['a tapped suggestion adds only its space', 'hel', 'hello ', ' '],
  ['double space turning into a full stop is ignored', 'cat ', 'cat. ', null],
];

for (const [name, before, after, key] of cases) {
  test(`phone edit: ${name}`, () => assert.equal(keyFromEdit(before, after), key));
}
