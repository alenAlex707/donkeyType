export function createEngine(text) {
  return {
    text,
    typed: [],
    cursor: 0,
    startTime: null,
    finished: text.length === 0,
    finishTime: null,
    totalKeystrokes: 0,
    correctKeystrokes: 0,
    log: [],
  };
}

export function isTypingKey(key) {
  return typeof key === 'string' && (key === 'Backspace' || key === 'Ctrl+Backspace' ||
    (key.length === 1 && !/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(key)));
}

function previousWord(typed, cursor) {
  const space = /\p{Zs}/u;
  while (cursor > 0 && space.test(typed[cursor - 1])) cursor--;
  while (cursor > 0 && !space.test(typed[cursor - 1])) cursor--;
  return cursor;
}

export function handleKey(state, key, timestamp) {
  if (state.finished || !isTypingKey(key)) return state;

  if (key === 'Backspace' || key === 'Ctrl+Backspace') {
    if (state.cursor === 0) return state;
    const cursor = key === 'Backspace' ? state.cursor - 1 : previousWord(state.typed, state.cursor);

    // Record deletions for replay while keeping the original attempts in accuracy.
    return {
      ...state,
      typed: state.typed.slice(0, cursor),
      cursor,
      log: [...state.log, { key, timestamp }],
    };
  }

  if (state.cursor === state.text.length) return state;

  const typed = [...state.typed, key];
  const cursor = typed.length;
  // A full passage with a typo must stay editable so it can be corrected.
  const finished = cursor === state.text.length && typed.every((char, index) => char === state.text[index]);
  return {
    ...state,
    typed,
    cursor,
    startTime: state.startTime ?? timestamp,
    finished,
    finishTime: finished ? timestamp : null,
    totalKeystrokes: state.totalKeystrokes + 1,
    correctKeystrokes: state.correctKeystrokes + Number(key === state.text[state.cursor]),
    log: [...state.log, { key, timestamp }],
  };
}

export function getCharStatus(state, index) {
  if (state.typed[index] === undefined) return 'pending';
  return state.typed[index] === state.text[index] ? 'correct' : 'wrong';
}

function countCorrectChars(state) {
  return state.typed.reduce((count, char, index) => count + Number(char === state.text[index]), 0);
}

export function getProgress(state) {
  return state.text.length === 0 ? 1 : countCorrectChars(state) / state.text.length;
}

function wordsPerMinute(state, now, charCount) {
  if (state.startTime === null) return 0;

  // Freeze the displayed speed once the player finishes.
  const endTime = state.finished ? state.finishTime : now;
  const minutes = (endTime - state.startTime) / 60_000;
  return minutes > 0 ? (charCount / 5) / minutes : 0;
}

export function getNetWpm(state, now) {
  return wordsPerMinute(state, now, countCorrectChars(state));
}

export function getRawWpm(state, now) {
  return wordsPerMinute(state, now, state.typed.length);
}

export function getAccuracy(state) {
  return state.totalKeystrokes === 0 ? 1 : state.correctKeystrokes / state.totalKeystrokes;
}
