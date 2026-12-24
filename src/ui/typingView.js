import { advanceNitro, createNitro, getNitroCharge } from '../engine/nitro.js';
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
import { changedRange, wordAt } from './passageDiff.js';
import './typingView.css';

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

export function mountTypingView({ onReset, onFinish, onStart, onKey, onLocalFinish }) {
  const panel = document.createElement('section');
  panel.className = 'typing-view';
  panel.setAttribute('aria-label', 'Typing practice');

  const passage = document.createElement('p');
  passage.className = 'typing-passage';
  const caret = document.createElement('span');
  caret.className = 'caret';
  caret.setAttribute('aria-hidden', 'true');
  const stats = document.createElement('div');
  stats.className = 'typing-stats';
  stats.innerHTML = `
    <dl class="telemetry">
      <div><dt>wpm</dt><dd data-stat="wpm">0</dd></div>
      <div><dt>accuracy</dt><dd data-stat="accuracy">100%</dd></div>
      <div><dt>stage</dt><dd data-stat="progress">0%</dd></div>
    </dl>
    <p class="start-hint">Start typing to launch</p>
    <p class="personal-best" hidden></p>
  `;
  const wpmStat = stats.querySelector('[data-stat="wpm"]');
  const accuracyStat = stats.querySelector('[data-stat="accuracy"]');
  const progressStat = stats.querySelector('[data-stat="progress"]');
  const bestStat = stats.querySelector('.personal-best');
  const startHint = stats.querySelector('.start-hint');
  const lapBar = document.createElement('div');
  lapBar.className = 'lap-bar';
  lapBar.innerHTML = '<div></div>';
  panel.append(passage, stats, lapBar);
  document.querySelector('.dashboard').append(panel);

  const pickPassage = createPassagePicker();
  let currentPassage;
  let bestLabel = '';
  let inputLocked = false;
  let renderedState;
  let characters = [];
  let activeCharacters = [];

  function setPassage(text) {
    state = createEngine(text);
    nitro = createNitro();
    bestLabel = '';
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
        // Every new round brings new text. Escape retries this one to race its ghost.
        resetRace(key === 'Enter' ? pickPassage() : currentPassage);
      }
      return;
    }

    if (!isTypingKey(key)) return;
    if (key === ' ' || event.key === 'Backspace') event.preventDefault();
    if (inputLocked) return;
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
  });

  function placeCaret(animate) {
    const next = characters[state.cursor];
    const last = characters.at(-1);
    if (!last) return;
    // Past the final letter there is no span to sit in front of, so use its right edge.
    const x = next ? next.offsetLeft : last.offsetLeft + last.offsetWidth;
    const { offsetTop, offsetHeight } = next ?? last;
    caret.style.transition = animate ? '' : 'none';
    caret.style.height = `${offsetHeight}px`;
    caret.style.transform = `translate(${x}px, ${offsetTop}px)`;
  }

  // Wrapping, and so every letter's position, can change with the panel's width.
  new ResizeObserver(() => placeCaret(false)).observe(passage);
  // So can a web font arriving after the first draw, even if the panel keeps its size.
  document.fonts.addEventListener('loadingdone', () => placeCaret(false));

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
      passage.replaceChildren(caret, ...characters);
    }

    if (state !== renderedState) {
      const { start, end } = changedRange(isNewPassage ? [] : renderedState.typed, state.typed);
      for (let index = start; index < end; index++) characters[index].className = getCharStatus(state, index);
      for (const span of activeCharacters) span.classList.remove('active');
      const word = wordAt(state.text, state.cursor);
      activeCharacters = characters.slice(Math.max(word.start, state.cursor), word.end);
      for (const span of activeCharacters) span.classList.add('active');
      placeCaret(!isNewPassage);
      lapBar.firstChild.style.transform = `scaleX(${getCurrentProgress()})`;
      renderedState = state;
    }
    // A blink signals waiting, so hold the caret solid while keys are arriving.
    const typing = state.log.length > 0 && now - state.log.at(-1).timestamp < 500;
    if (caret.classList.contains('typing') !== typing) caret.classList.toggle('typing', typing);

    const waiting = state.startTime === null && !inputLocked;
    if (startHint.hidden !== !waiting) startHint.hidden = !waiting;
    setText(wpmStat, String(Math.round(getNetWpm(state, now))));
    setText(accuracyStat, `${Math.round(getAccuracy(state) * 100)}%`);
    setText(progressStat, `${Math.round(getCurrentProgress() * 100)}%`);
    setText(bestStat, bestLabel);
    if (bestStat.hidden !== !bestLabel) bestStat.hidden = !bestLabel;

    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
  return { panel, setPassage, setInputLocked };
}

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}
