import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createPassagePicker, passages } from './passages.js';

test('passages are plain lowercase words of a similar length', () => {
  for (const { id, text } of passages) {
    assert.match(text, /^[a-z]+( [a-z]+)*$/, id);
    assert.doesNotMatch(text, /\b(\w+) \1\b/, `${id} repeats a word`);
    assert(text.length >= 115 && text.length <= 150, `${id} is ${text.length} characters`);
  }
  assert.equal(new Set(passages.map(({ id }) => id)).size, passages.length);
});

test('solo and multiplayer share the same passages', () => {
  const server = JSON.parse(readFileSync(new URL('../../server/passages.json', import.meta.url), 'utf8'));
  assert.deepEqual(server, passages);
});

test('every passage is played once before any repeats, and never twice in a row', () => {
  const pick = createPassagePicker();
  const played = Array.from({ length: passages.length * 3 }, pick);
  for (let start = 0; start < played.length; start += passages.length) {
    assert.equal(new Set(played.slice(start, start + passages.length)).size, passages.length);
  }
  for (let i = 1; i < played.length; i++) assert.notEqual(played[i], played[i - 1]);
});
