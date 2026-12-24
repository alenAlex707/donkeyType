import { stretchWords } from './wordStretch.js';

const slideMs = 55;
const popMs = 70;
const popScale = 1.3;

// Closing a share of the gap that depends on elapsed time gives the same motion
// at any frame rate. The last sliver is skipped so the movement really ends.
function ease(from, to, elapsedMs, timeMs, sliver) {
  const next = from + (to - from) * (1 - Math.exp(-elapsedMs / timeMs));
  return Math.abs(to - next) < sliver ? to : next;
}

// Draws the passage as one line that slides under the caret, with the word being typed enlarged.
export function createSlidingLine(line, passage) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let words = [];
  let characters = [];
  let wordOf = [];
  let cursor = 0;
  let typing = false;
  let x = 0;
  let target = 0;

  function setText(text) {
    characters = [];
    wordOf = [];
    // Each word keeps its trailing space, so the gap grows and moves along with it.
    words = (text.match(/\S+\s*/g) ?? []).map((part, index) => {
      const element = document.createElement('span');
      element.className = 'word';
      for (const char of part) {
        const span = document.createElement('span');
        span.textContent = char;
        span.className = 'pending';
        element.append(span);
        characters.push(span);
        wordOf.push(index);
      }
      return { element, left: 0, width: 0, scale: 1 };
    });
    passage.replaceChildren(...words.map(({ element }) => element));
    return characters;
  }

  function aim(nextCursor, isTyping) {
    cursor = nextCursor;
    typing = isTyping;
    if (!characters.length) return;
    // Past the final letter there is no span to aim at, so use its right edge.
    const letter = characters[cursor] ?? characters.at(-1);
    const edge = characters[cursor] ? 0 : letter.offsetWidth;
    target = words[wordOf[cursor] ?? words.length - 1].left + letter.offsetLeft + edge;
  }

  function draw() {
    const { shifts, point } = stretchWords(words, x);
    words.forEach((word, index) => {
      const transform = shifts[index] || word.scale !== 1 ? `translateX(${shifts[index]}px) scale(${word.scale})` : '';
      // Inside a word only the line moves, so skipping the rest avoids redrawing its text.
      if (word.transform !== transform) word.element.style.transform = transform;
      word.transform = transform;
    });
    passage.style.transform = `translateX(${-point}px)`;
  }

  function step(elapsedMs) {
    const active = typing && !reducedMotion.matches ? wordOf[cursor] : -1;
    let moved = x !== target;
    x = reducedMotion.matches ? target : ease(x, target, elapsedMs, slideMs, 0.5);
    words.forEach((word, index) => {
      const goal = index === active ? popScale : 1;
      if (word.scale === goal) return;
      word.scale = ease(word.scale, goal, elapsedMs, popMs, 0.002);
      moved = true;
    });
    if (moved) draw();
  }

  function snap() {
    // Offsets ignore transforms, so these stay the plain positions even mid-animation.
    for (const word of words) {
      word.left = word.element.offsetLeft;
      word.width = word.element.offsetWidth;
    }
    aim(cursor, typing);
    x = target;
    draw();
  }

  // Letter positions change with the text size, and so with the window.
  new ResizeObserver(snap).observe(line);
  // So can a web font arriving after the first draw, even if the line keeps its size.
  document.fonts.addEventListener('loadingdone', snap);

  return { setText, aim, step, snap };
}
