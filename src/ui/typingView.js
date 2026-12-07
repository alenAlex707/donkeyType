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
  return state ? getProgress(state) : 0;
}

export function getRaceStartTime() {
  return state?.startTime ?? null;
}

function bestTimeLabel(run) {
  return run ? `Best to beat ${(run.duration / 1000).toFixed(2)} s` : '';
}

export function mountTypingView({ onReset, onFinish }) {
  const panel = document.createElement('section');
  panel.className = 'typing-view';
  panel.setAttribute('aria-label', 'Typing practice');

  const passage = document.createElement('p');
  passage.className = 'typing-passage';
  const stats = document.createElement('p');
  stats.className = 'typing-stats';
  panel.append(passage, stats);
  document.body.append(panel);

  let currentPassage;
  let bestLabel;
  let renderedState;
  let characters = [];

  function resetRace(nextPassage) {
    currentPassage = nextPassage;
    state = createEngine(nextPassage.text);
    bestLabel = bestTimeLabel(onReset(nextPassage));
  }

  resetRace(getRandomPassage());

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;

    const { key } = event;
    if (key === 'Enter' || key === 'Escape') {
      event.preventDefault();
      if (!event.repeat) resetRace(key === 'Enter' ? currentPassage : getRandomPassage(currentPassage.id));
      return;
    }

    if (!isTypingKey(key)) return;
    if (key === ' ' || key === 'Backspace') event.preventDefault();
    const next = handleKey(state, key, performance.now());

    // Save at the finish event so later frames only read the result.
    if (!state.finished && next.finished) {
      const run = {
        text: next.text,
        log: next.log,
        duration: next.finishTime - next.startTime,
        netWpm: getNetWpm(next, next.finishTime),
      };
      const { saved, bestRun } = onFinish(currentPassage, run);
      bestLabel = saved ? 'New best!' : bestTimeLabel(bestRun);
    }
    state = next;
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

    const wpm = Math.round(getNetWpm(state, now));
    const accuracy = Math.round(getAccuracy(state) * 100);
    const progress = Math.round(getProgress(state) * 100);
    const summary = [`${wpm} WPM`, `${accuracy}% accuracy`, `${progress}% progress`];
    if (bestLabel) summary.push(bestLabel);
    const statsText = summary.join(' · ');
    if (stats.textContent !== statsText) stats.textContent = statsText;

    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
}
