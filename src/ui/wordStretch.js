// Works out where each word is drawn when some are scaled up. Later words move
// along by the extra width, so a big word pushes its neighbours instead of covering them.
export function stretchWords(words, x) {
  let shift = 0;
  let point = x;
  const shifts = words.map(({ left, width, scale }) => {
    const own = shift;
    if (x >= left) point = left + own + (x - left) * scale;
    shift += width * (scale - 1);
    return own;
  });
  // `point` is where x ends up, so the caret can stay on the same letter.
  return { shifts, point };
}
