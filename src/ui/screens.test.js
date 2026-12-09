import assert from 'node:assert/strict';
import test from 'node:test';
import { getScreen } from './screens.js';

const cases = [
  ['solo', 'solo', undefined, false],
  ['lobby', 'multi', 'lobby', false],
  ['countdown', 'multi', 'countdown', false],
  ['racing', 'multi', 'racing', false],
  ['waiting', 'multi', 'racing', true],
  ['results', 'multi', 'finished', true],
];

for (const [screen, mode, status, localFinished] of cases) {
  test(`maps race state to ${screen}`, () => {
    assert.equal(getScreen({ mode, status, localFinished }), screen);
  });
}

test('a server-finished race shows results even if the local player did not finish', () => {
  assert.equal(getScreen({ mode: 'multi', status: 'finished', localFinished: false }), 'results');
});
