export function wordAt(text, cursor) {
  // Sitting on a space means the word ahead is next, so highlight nothing yet.
  let start = cursor;
  let end = cursor;
  while (start > 0 && text[start - 1] !== ' ' && text[cursor] !== ' ') start--;
  while (end < text.length && text[end] !== ' ') end++;
  return { start, end };
}

export function changedRange(before, after) {
  // Several keys can land between two frames, so compare the letters as well as
  // the lengths. Backspace followed by a new key leaves the length unchanged.
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  return { start, end: Math.max(before.length, after.length) };
}
