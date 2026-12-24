import assert from 'node:assert/strict';
import test from 'node:test';
import { countTypos, missedLetters } from './mistakes.js';
import { createEngine, handleKey } from './typingEngine.js';

function run(text, keys) {
  return keys.reduce((state, key, index) => handleKey(state, key, index * 100), createEngine(text));
}

test('typos count only letters that are still wrong', () => {
  assert.equal(countTypos(run('cat', ['c', 'x', 'y'])), 2);
  assert.equal(countTypos(run('cat', ['c', 'x', 'Backspace', 'a'])), 0);
});

test('missed letters include corrected typos, most missed first', () => {
  const { text, log } = run('a tea', ['a', 'x', 'Backspace', ' ', 'r', 'Backspace', 'r', 'Backspace', 't', 'e', 'a']);
  assert.deepEqual(missedLetters(text, log), [{ letter: 't', count: 2 }, { letter: ' ', count: 1 }]);
});

test('a clean run has no missed letters', () => {
  const { text, log } = run('cat', ['c', 'a', 't']);
  assert.deepEqual(missedLetters(text, log), []);
});
