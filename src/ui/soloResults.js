function comparison(run, previousBest) {
  if (!previousBest) return 'First finish on this passage. Your ghost is ready.';
  const seconds = Math.abs(run.duration - previousBest.duration) / 1000;
  return run.duration < previousBest.duration
    ? `${seconds.toFixed(2)} s faster than your previous best`
    : `${seconds.toFixed(2)} s behind your best`;
}

export function mountSoloResults() {
  const card = document.createElement('section');
  card.className = 'solo-results';
  card.setAttribute('role', 'status');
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
      <kbd>Enter</kbd> Next race <kbd>Esc</kbd> Race your ghost
    `;
    card.hidden = false;
  }

  return { show, hide: () => { card.hidden = true; } };
}
