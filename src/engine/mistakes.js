import { createEngine, handleKey } from './typingEngine.js';

export function countTypos({ text, typed }) {
  return typed.reduce((count, char, index) => count + Number(char !== text[index]), 0);
}

// Replaying the run finds typos that were corrected, which the final text no longer shows.
export function missedLetters(text, log) {
  const misses = new Map();
  let state = createEngine(text);
  for (const { key, timestamp } of log) {
    const next = handleKey(state, key, timestamp);
    const missed = next.totalKeystrokes > state.totalKeystrokes && next.correctKeystrokes === state.correctKeystrokes;
    const expected = text[state.cursor];
    if (missed) misses.set(expected, (misses.get(expected) ?? 0) + 1);
    state = next;
  }
  return [...misses].map(([letter, count]) => ({ letter, count })).sort((a, b) => b.count - a.count);
}
