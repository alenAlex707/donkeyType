export function changedRange(before, after) {
  // Several keys can land between two frames, so compare the letters as well as
  // the lengths. Backspace followed by a new key leaves the length unchanged.
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  return { start, end: Math.max(before.length, after.length) };
}
