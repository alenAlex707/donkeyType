import { advanceNitro, createNitro, getNitroCharge } from '../engine/nitro.js';
import { countTypos } from '../engine/mistakes.js';
import { createPassagePicker } from '../engine/passages.js';
import {
  createEngine,
  getAccuracy,
  getCharStatus,
  getNetWpm,
  getProgress,
  handleKey,
  isTypingKey,
} from '../engine/typingEngine.js';
import { changedRange } from './passageDiff.js';
import './typingView.css';

const confirmWindowMs = 2000;
const slideMs = 55;

let state;
let nitro = createNitro();

export function getCurrentProgress() {
  return state?.text ? getProgress(state) : 0;
}

export function getRaceStartTime() {
  return state?.startTime ?? null;
}

export function getCurrentNitroCharge(now) {
  return getNitroCharge(nitro, now);
}

function bestTimeLabel(run) {
  return run ? `Best ${(run.duration / 1000).toFixed(2)} s` : '';
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

export function mountTypingView({ onReset, onFinish, onStart, onKey, onLocalFinish }) {
  const panel = document.createElement('section');
  panel.className = 'typing-view';
  panel.setAttribute('aria-label', 'Typing practice');

  const passage = document.createElement('p');
  passage.className = 'typing-passage';
  const line = document.createElement('div');
  line.className = 'typing-line';
  const caret = document.createElement('span');
  caret.className = 'caret';
  caret.setAttribute('aria-hidden', 'true');
  // The caret stays put and the words slide under it, so your eyes can stay in one place.
  line.append(passage, caret);
  const stats = document.createElement('div');
  stats.className = 'typing-stats';
  stats.innerHTML = `
    <dl class="telemetry">
      <div><dt>wpm</dt><dd data-stat="wpm">0</dd></div>
      <div><dt>accuracy</dt><dd data-stat="accuracy">100%</dd></div>
      <div><dt>stage</dt><dd data-stat="progress">0%</dd></div>
    </dl>
    <p class="race-hint" role="status"></p>
    <p class="personal-best" hidden></p>
  `;
  const wpmStat = stats.querySelector('[data-stat="wpm"]');
  const accuracyStat = stats.querySelector('[data-stat="accuracy"]');
  const progressStat = stats.querySelector('[data-stat="progress"]');
  const bestStat = stats.querySelector('.personal-best');
  const hint = stats.querySelector('.race-hint');
  const focusHint = document.createElement('p');
  focusHint.className = 'focus-hint';
  const lapBar = document.createElement('div');
  lapBar.className = 'lap-bar';
  lapBar.innerHTML = '<div></div>';
  panel.append(line, focusHint, stats, lapBar);
  document.querySelector('.dashboard').append(panel);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pickPassage = createPassagePicker();
  let currentPassage;
  let bestLabel = '';
  let inputLocked = false;
  let renderedState;
  let characters = [];
  let lineX = 0;
  let lineTarget = 0;
  let lastFrame = performance.now();
  let firstTypo;
  let typos = 0;
  let restart = { key: null, until: 0 };

  function setPassage(text) {
    state = createEngine(text);
    nitro = createNitro();
    bestLabel = '';
    restart = { key: null, until: 0 };
  }

  function setInputLocked(locked) {
    inputLocked = locked;
    panel.classList.toggle('input-locked', locked);
  }

  function resetRace(nextPassage) {
    currentPassage = nextPassage;
    setPassage(nextPassage.text);
    bestLabel = bestTimeLabel(onReset(nextPassage));
  }

  function focusPassage() {
    // Keys reach the race whenever no form control is holding them.
    document.activeElement?.blur();
  }

  function startNewRace() {
    resetRace(pickPassage());
    focusPassage();
  }

  function retryRace() {
    resetRace(currentPassage);
    focusPassage();
  }

  function requestRestart(key) {
    const now = performance.now();
    const racing = state.startTime !== null && !state.finished;
    // One stray key shouldn't throw away a run, so ask for it twice mid-race.
    if (racing && !(restart.key === key && now < restart.until)) {
      restart = { key, until: now + confirmWindowMs };
      return;
    }
    // Every new round brings new text. Escape retries this one to race its ghost.
    if (key === 'Enter') startNewRace();
    else retryRace();
  }

  panel.addEventListener('click', focusPassage);

  if (onStart) {
    setPassage('');
    setInputLocked(true);
  } else {
    resetRace(pickPassage());
  }

  window.addEventListener('keydown', (event) => {
    const wordDelete = event.ctrlKey && event.key === 'Backspace';
    if ((event.ctrlKey && !wordDelete) || event.metaKey || event.altKey || event.isComposing) return;
    // Form controls need their own typing and keyboard activation.
    if (event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.closest('input, textarea, select, button, a'))) return;

    const key = wordDelete ? 'Ctrl+Backspace' : event.key;
    if (key === 'Enter' || key === 'Escape') {
      event.preventDefault();
      if (event.repeat) return;
      if (onStart) {
        if (key === 'Enter') onStart();
      } else {
        requestRestart(key);
      }
      return;
    }

    if (!isTypingKey(key)) return;
    if (key === ' ' || event.key === 'Backspace') event.preventDefault();
    pressKey(key);
  });

  function pressKey(key) {
    if (inputLocked) return;
    restart = { key: null, until: 0 };
    const previous = state;
    const timestamp = performance.now();
    state = handleKey(previous, key, timestamp);
    if (state === previous) return;
    nitro = advanceNitro(nitro, previous, state, timestamp);
    onKey?.(key);
    if (state.finished) onLocalFinish?.();

    // Save at the finish event so later frames only read the result.
    if (onFinish && state.finished) {
      const run = {
        text: state.text,
        log: state.log,
        duration: state.finishTime - state.startTime,
        netWpm: getNetWpm(state, state.finishTime),
      };
      const { saved, bestRun } = onFinish(currentPassage, run, getAccuracy(state));
      bestLabel = saved ? 'New best!' : bestTimeLabel(bestRun);
    }
  }

  function isStuckOnTypos() {
    return !state.finished && state.text.length > 0 && state.cursor === state.text.length;
  }

  function hintText(now) {
    if (inputLocked || state.finished) return '';
    if (now < restart.until) {
      return restart.key === 'Enter' ? 'Press Enter again for a new race' : 'Press Esc again to restart';
    }
    if (isStuckOnTypos()) return `${plural(typos, 'typo')} left. Backspace to fix ${typos === 1 ? 'it' : 'them'}`;
    if (state.startTime === null) return 'Start typing to launch';
    return typos > 0 ? `${plural(typos, 'typo')} to fix` : '';
  }

  function focusHintText() {
    if (state.finished || inputLocked) return '';
    const focused = document.activeElement;
    const elsewhere = focused?.closest('input, textarea, select, button, a');
    return elsewhere || !document.hasFocus() ? 'Click here to type' : '';
  }

  function markFirstTypo() {
    firstTypo?.classList.remove('first-typo');
    firstTypo = isStuckOnTypos() ? characters.find((_, index) => getCharStatus(state, index) === 'wrong') : undefined;
    firstTypo?.classList.add('first-typo');
  }

  function aimLine() {
    const next = characters[state.cursor];
    const last = characters.at(-1);
    if (!last) return;
    // Past the final letter there is no span to aim at, so use its right edge.
    lineTarget = next ? next.offsetLeft : last.offsetLeft + last.offsetWidth;
  }

  function moveLine(x) {
    lineX = x;
    passage.style.transform = `translateX(${-x}px)`;
  }

  function slideLine(elapsedMs) {
    if (lineX === lineTarget) return;
    const gap = lineTarget - lineX;
    // Closing a share of the gap that depends on elapsed time turns separate
    // key presses into one steady glide, whatever the frame rate.
    const share = reducedMotion.matches || Math.abs(gap) < 0.5 ? 1 : 1 - Math.exp(-elapsedMs / slideMs);
    moveLine(share === 1 ? lineTarget : lineX + gap * share);
  }

  function snapLine() {
    aimLine();
    moveLine(lineTarget);
  }

  // Letter positions change with the text size, and so with the window.
  new ResizeObserver(snapLine).observe(line);
  // So can a web font arriving after the first draw, even if the line keeps its size.
  document.fonts.addEventListener('loadingdone', snapLine);

  function render(now) {
    const isNewPassage = state.text !== renderedState?.text;
    // Keep the existing spans while typing so only their styles need updating.
    if (isNewPassage) {
      characters = state.text.split('').map((char) => {
        const span = document.createElement('span');
        span.textContent = char;
        span.className = 'pending';
        return span;
      });
      passage.replaceChildren(...characters);
    }

    if (state !== renderedState) {
      const { start, end } = changedRange(isNewPassage ? [] : renderedState.typed, state.typed);
      for (let index = start; index < end; index++) characters[index].className = getCharStatus(state, index);
      if (isNewPassage) snapLine();
      else aimLine();
      lapBar.firstChild.style.transform = `translateX(${(getCurrentProgress() - 1) * 100}%)`;
      typos = countTypos(state);
      markFirstTypo();
      renderedState = state;
    }
    slideLine(now - lastFrame);
    lastFrame = now;
    // A blink signals waiting, so hold the caret solid while keys are arriving.
    const typing = state.log.length > 0 && now - state.log.at(-1).timestamp < 500;
    if (caret.classList.contains('typing') !== typing) caret.classList.toggle('typing', typing);

    setText(hint, hintText(now));
    hint.classList.toggle('urgent', isStuckOnTypos() || now < restart.until);
    const focusText = focusHintText();
    // Keep the old words while the hint fades out.
    if (focusText) setText(focusHint, focusText);
    panel.classList.toggle('needs-focus', Boolean(focusText));
    setText(wpmStat, String(Math.round(getNetWpm(state, now))));
    setText(accuracyStat, `${Math.round(getAccuracy(state) * 100)}%`);
    setText(progressStat, `${Math.round(getCurrentProgress() * 100)}%`);
    setText(bestStat, bestLabel);
    if (bestStat.hidden !== !bestLabel) bestStat.hidden = !bestLabel;

    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
  return { panel, setPassage, setInputLocked, startNewRace, retryRace };
}

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}
