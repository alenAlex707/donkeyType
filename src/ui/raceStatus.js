export function mountRaceStatus(panel) {
  const status = document.createElement('p');
  status.className = 'race-status';
  status.setAttribute('role', 'status');
  const list = document.createElement('ol');
  list.className = 'race-standings';
  list.setAttribute('aria-label', 'Standings');
  panel.prepend(status);
  panel.append(list);

  let deadline;

  function setStatus(text) {
    deadline = undefined;
    status.textContent = text;
  }

  function setCountdown(now, countdownMs) {
    deadline = now + countdownMs;
    updateCountdown(now);
  }

  function updateCountdown(now) {
    if (deadline === undefined) return;
    const count = Math.ceil((deadline - now) / 1000);
    const text = count > 0 ? `Starting in ${count}…` : 'Starting…';
    if (status.textContent !== text) status.textContent = text;
  }

  function setRows(rows, label) {
    if (list.getAttribute('aria-label') === label && rows.length === list.childElementCount &&
        rows.every((text, index) => text === list.children[index].textContent)) return;
    list.setAttribute('aria-label', label);
    list.replaceChildren(...rows.map((text) => {
      const row = document.createElement('li');
      row.textContent = text;
      return row;
    }));
  }

  function showStandings(players) {
    const ordered = [...players].sort((a, b) => b.progress - a.progress);
    setRows(ordered.map(({ name, progress, finished }) => (
      `${name} · ${Math.round(progress * 100)}%${finished ? ' ✓' : ''}`
    )), 'Standings');
  }

  function showResults(results) {
    setRows(results.map(({ name, finishTime }) => (
      `${name} · ${finishTime === null ? 'DNF' : `${(finishTime / 1000).toFixed(2)} s`}`
    )), 'Results');
  }

  return { setStatus, setCountdown, updateCountdown, showStandings, showResults };
}
