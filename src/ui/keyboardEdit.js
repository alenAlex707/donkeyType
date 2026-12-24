// Phone keyboards often report only the edited text, not which key was pressed,
// so work out the key from what changed.
export function keyFromEdit(before, after) {
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  const removed = before.length - start;
  const added = after.slice(start);

  if (!added) {
    if (removed === 0) return null;
    // Holding delete on a phone clears whole words at once.
    return removed === 1 ? 'Backspace' : 'Ctrl+Backspace';
  }
  if (removed === 0 && added.length === 1) return added;
  // Autocorrect rewrites a word when space is pressed. Keep the space the player
  // typed and ignore the correction, so the keyboard can't fix typos for them.
  return added.endsWith(' ') && !before.endsWith(' ') ? ' ' : null;
}
