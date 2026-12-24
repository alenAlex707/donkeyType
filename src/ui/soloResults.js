import { missedLetters } from '../engine/mistakes.js';

function comparison(run, previousBest) {
  if (!previousBest) return 'First finish on this passage. Your ghost is ready.';
  const seconds = Math.abs(run.duration - previousBest.duration) / 1000;
  return run.duration < previousBest.duration
    ? `${seconds.toFixed(2)} s faster than your previous best`
    : `${seconds.toFixed(2)} s behind your best`;
}

function describeMisses(misses) {
  if (misses.length === 0) return 'No typos. A clean run.';
  const worst = misses.slice(0, 3).map(({ letter, count }) => (
    `<b>${letter === ' ' ? 'space' : letter}</b>${count > 1 ? ` ×${count}` : ''}`
  ));
  return `Missed most: ${worst.join(', ')}`;
}

function suggestion(accuracy, isBest) {
  if (accuracy < 0.95) return 'Try easing off a little. Clean typing fires nitro.';
  return isBest ? 'Race your ghost to beat this time.' : 'You’re close. Race your ghost again.';
}

export function mountSoloResults({ onNext, onRetry }) {
  const card = document.createElement('section');
  card.className = 'solo-results';
  card.setAttribute('role', 'status');
  card.addEventListener('click', ({ target }) => {
    const action = target.closest('button')?.dataset.action;
    if (action === 'next') onNext();
    if (action === 'retry') onRetry();
  });
  card.hidden = true;
  document.body.append(card);

  function show(run, accuracy, previousBest) {
    const isBest = !previousBest || run.duration < previousBest.duration;
    card.classList.toggle('best', isBest);
    card.innerHTML = `
      <h2>${isBest ? 'New stage record' : 'Stage complete'}</h2>
      <p>${comparison(run, previousBest)}</p>
      <dl>
        <div><dt>Time</dt><dd>${(run.duration / 1000).toFixed(2)} s</dd></div>
        <div><dt>Net WPM</dt><dd>${Math.round(run.netWpm)}</dd></div>
        <div><dt>Accuracy</dt><dd>${Math.round(accuracy * 100)}%</dd></div>
      </dl>
      <p class="misses">${describeMisses(missedLetters(run.text, run.log))}</p>
      <p>${suggestion(accuracy, isBest)}</p>
      <div class="race-actions">
        <button type="button" class="primary" data-action="next">Next race <kbd>Enter</kbd></button>
        <button type="button" data-action="retry">Race ghost <kbd>Esc</kbd></button>
      </div>
    `;
    card.hidden = false;
  }

  return { show, hide: () => { card.hidden = true; } };
}
