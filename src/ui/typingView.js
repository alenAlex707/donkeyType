import { getRandomPassage } from '../engine/passages.js';
import {
  createEngine,
  getAccuracy,
  getCharStatus,
  getNetWpm,
  getProgress,
  handleKey,
  isTypingKey,
} from '../engine/typingEngine.js';
import './typingView.css';

let state;

export function getCurrentProgress() {
  return state?.text ? getProgress(state) : 0;
}

export function getRaceStartTime() {
  return state?.startTime ?? null;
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
  const stats = document.createElement('div');
  stats.className = 'typing-stats';
  stats.innerHTML = `
    <dl class="telemetry">
      <div><dt>wpm</dt><dd data-stat="wpm">0</dd></div>
      <div><dt>accuracy</dt><dd data-stat="accuracy">100%</dd></div>
      <div><dt>lap</dt><dd data-stat="progress">0%</dd></div>
    </dl>
    <p class="personal-best" hidden></p>
  `;
  const wpmStat = stats.querySelector('[data-stat="wpm"]');
  const accuracyStat = stats.querySelector('[data-stat="accuracy"]');
  const progressStat = stats.querySelector('[data-stat="progress"]');
  const bestStat = stats.querySelector('.personal-best');
  panel.append(passage, stats);
  document.querySelector('.dashboard').append(panel);

  let currentPassage;
  let bestLabel = '';
  let inputLocked = false;
  let renderedState;
  let characters = [];

  function setPassage(text) {
    state = createEngine(text);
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
    resetRace(getRandomPassage());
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
        resetRace(key === 'Enter' ? currentPassage : getRandomPassage(currentPassage.id));
      }
      return;
    }

    if (!isTypingKey(key)) return;
    if (key === ' ' || event.key === 'Backspace') event.preventDefault();
    if (inputLocked) return;
    const previous = state;
    state = handleKey(previous, key, performance.now());
    if (state === previous) return;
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
      const { saved, bestRun } = onFinish(currentPassage, run);
      bestLabel = saved ? 'New best!' : bestTimeLabel(bestRun);
    }
  });

  function render(now) {
    // Keep the existing spans while typing so only their styles need updating.
    if (state.text !== renderedState?.text) {
      characters = state.text.split('').map((char) => {
        const span = document.createElement('span');
        span.textContent = char;
        return span;
      });
      passage.replaceChildren(...characters);
    }

    if (state !== renderedState) {
      const needsCorrection = !state.finished && state.cursor === state.text.length;
      characters.forEach((span, index) => {
        span.className = getCharStatus(state, index);
        span.classList.toggle('caret', index === state.cursor);
        span.classList.toggle('caret-end', needsCorrection && index === characters.length - 1);
      });
      renderedState = state;
    }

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
