import './screens.css';

const goDurationMs = 600;
const seats = 5;
const placings = ['won', 'finished 2nd', 'finished 3rd', 'finished 4th', 'finished 5th'];

export function mountRaceStatus(panel, { onStart, onLeave }) {
  const overlay = document.createElement('div');
  overlay.className = 'race-overlay';
  overlay.innerHTML = `
    <section class="room-panel connection-panel" aria-labelledby="connection-title" hidden>
      <h2 id="connection-title" role="status"></h2>
      <p class="connection-detail" hidden></p>
      <div class="race-actions" hidden>
        <button type="button" class="primary" data-action="reload">Try again</button>
        <button type="button" data-action="solo">Play solo</button>
      </div>
    </section>
    <section class="room-panel lobby-panel" aria-labelledby="room-title" hidden>
      <h2 id="room-title">Room <code class="room-code"></code></h2>
      <h3>Drivers</h3>
      <ul aria-label="Drivers"></ul>
      <div class="race-actions">
        <button type="button" data-action="copy">Copy invite link</button>
        <button type="button" class="primary" data-action="start">Start</button>
      </div>
      <p class="copy-status" role="status" hidden></p>
      <input class="invite-url" aria-label="Invite link" readonly hidden>
    </section>
    <div class="race-countdown" role="status" hidden></div>
    <section class="room-panel results-panel" aria-labelledby="results-title" hidden>
      <h2 id="results-title">Results</h2>
      <div class="results-scroll">
        <table aria-labelledby="results-title">
          <thead><tr><th>Rank</th><th>Name</th><th>Time</th><th>Net WPM</th><th>Accuracy</th></tr></thead>
          <tbody></tbody>
        </table>
      </div>
      <div class="race-actions">
        <button type="button" class="primary" data-action="again">Race again</button>
        <button type="button" data-action="leave">Leave room</button>
      </div>
    </section>
    <ol class="race-standings" aria-label="Standings" hidden></ol>
    <p class="room-reference" hidden>Room <code class="room-code"></code></p>
  `;
  document.body.append(overlay);

  const connection = overlay.querySelector('.connection-panel');
  const connectionActions = connection.querySelector('.race-actions');
  const lobby = overlay.querySelector('.lobby-panel');
  const roomReference = overlay.querySelector('.room-reference');
  const lobbyPlayers = lobby.querySelector('ul');
  const countdown = overlay.querySelector('.race-countdown');
  const resultsPanel = overlay.querySelector('.results-panel');
  const resultRows = resultsPanel.querySelector('tbody');
  const waiting = document.createElement('p');
  waiting.className = 'race-status';
  waiting.setAttribute('role', 'status');
  waiting.hidden = true;
  const standings = overlay.querySelector('.race-standings');
  panel.prepend(waiting);
  setRateLimited(false);

  overlay.querySelector('[data-action="reload"]').addEventListener('click', () => location.reload());
  overlay.querySelector('[data-action="solo"]').addEventListener('click', onLeave);
  overlay.querySelector('[data-action="start"]').addEventListener('click', onStart);
  overlay.querySelector('[data-action="again"]').addEventListener('click', onStart);
  overlay.querySelector('[data-action="leave"]').addEventListener('click', onLeave);
  lobby.querySelector('[data-action="copy"]').addEventListener('click', copyInvite);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let roomCode = '';
  let screen;
  let deadline;
  let goUntil;

  function setRoomCode(code) {
    roomCode = code;
    for (const element of overlay.querySelectorAll('.room-code')) element.textContent = code;
  }

  async function copyInvite() {
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set('room', roomCode);
    const feedback = lobby.querySelector('.copy-status');
    const field = lobby.querySelector('.invite-url');
    feedback.hidden = false;
    try {
      await navigator.clipboard.writeText(url.href);
      feedback.textContent = 'Invite link copied.';
      field.hidden = true;
    } catch {
      // The link is still usable if the browser blocks clipboard access.
      feedback.textContent = 'Select and copy the invite link.';
      field.value = url.href;
      field.hidden = false;
      field.select();
    }
  }

  function showConnection(title, reason = '', disconnected = false) {
    screen = undefined;
    goUntil = undefined;
    connection.hidden = false;
    connection.querySelector('h2').textContent = title;
    const detail = connection.querySelector('.connection-detail');
    detail.textContent = reason;
    detail.hidden = !reason;
    connectionActions.hidden = !disconnected;
    lobby.hidden = resultsPanel.hidden = countdown.hidden = panel.hidden = true;
    standings.hidden = true;
    roomReference.hidden = !roomCode;
  }

  function showScreen(next, now, countdownMs) {
    if (next === 'countdown') {
      deadline = now + countdownMs;
      goUntil = undefined;
    } else if (screen === 'countdown' && next === 'racing') {
      goUntil = now + goDurationMs;
    }
    if (next === 'lobby' || next === 'results') goUntil = undefined;

    screen = next;
    connection.hidden = true;
    lobby.hidden = next !== 'lobby';
    roomReference.hidden = !roomCode || next === 'lobby';
    resultsPanel.hidden = next !== 'results';
    panel.hidden = next === 'lobby' || next === 'results';
    standings.hidden = panel.hidden;
    waiting.hidden = next !== 'waiting';
    updateClock(now);
  }

  function updateClock(now) {
    let label = '';
    if (screen === 'countdown') {
      // Derive the number from the latest message so a missed frame can't extend the countdown.
      const remaining = Math.ceil((deadline - now) / 1000);
      label = remaining > 0 ? String(remaining) : '…';
    } else if (goUntil !== undefined && now < goUntil) {
      label = 'GO';
    }
    if (countdown.textContent !== label) {
      countdown.textContent = label;
      countdown.classList.toggle('go', label === 'GO');
      if (label && !reducedMotion.matches) {
        countdown.animate([{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }],
          { duration: 260, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
      }
    }
    if (countdown.hidden !== !label) countdown.hidden = !label;
  }

  function showPlayers(players) {
    // Showing the empty seats tells the host at a glance how many more can join.
    const open = Array.from({ length: Math.max(0, seats - players.length) }, () => ({ name: 'Open seat', value: '', open: true }));
    setList(lobbyPlayers, [...players.map((player) => ({ ...player, value: player.local ? 'You' : '' })), ...open]);
  }

  function setRateLimited(limited) {
    panel.classList.toggle('rate-limited', limited);
    waiting.textContent = limited
      ? 'Keystroke limit exceeded. Rejoin next round.'
      : 'Finished. Waiting for other drivers…';
  }

  function showStandings(players) {
    const ordered = [...players].sort((a, b) => b.progress - a.progress);
    setList(standings, ordered.map(({ name, color, local, progress, finished, rateLimited }) => ({
      name,
      color,
      local,
      progress,
      value: rateLimited ? 'Rate limited' : finished ? 'Finished' : `${Math.round(progress * 100)}%`,
    })));
  }

  function showResults(results, localId, colorOf) {
    const place = results.findIndex(({ id, finishTime }) => id === localId && finishTime !== null);
    resultsPanel.querySelector('h2').textContent = place === -1 ? 'Race results' : `You ${placings[place]}`;
    resultRows.replaceChildren(...results.map(({ id, name, finishTime, netWpm, accuracy, rateLimited }, index) => {
      const row = document.createElement('tr');
      row.classList.toggle('local-result', id === localId);
      row.classList.toggle('winner', index === 0 && finishTime !== null);
      row.style.setProperty('--driver', colorOf(id));
      const time = rateLimited ? 'Rate limited' : finishTime === null ? 'DNF' : `${(finishTime / 1000).toFixed(2)} s`;
      const rank = finishTime === null ? '—' : String(index + 1);
      for (const value of [rank, name, time, Math.round(netWpm), `${Math.round(accuracy * 100)}%`]) {
        row.insertCell().textContent = value;
      }
      return row;
    }));
  }

  return { setRoomCode, showConnection, showScreen, updateClock, showPlayers, showStandings, showResults, setRateLimited };
}

function setList(list, rows) {
  // Snapshots arrive frequently, so keep unchanged driver labels in place.
  while (list.childElementCount > rows.length) list.lastElementChild.remove();
  rows.forEach(({ name, value, color, progress = 0, local = false, open = false }, index) => {
    let row = list.children[index];
    if (!row) {
      row = document.createElement('li');
      row.append(document.createElement('span'));
      row.append(document.createElement('strong'));
      list.append(row);
    }
    if (row.firstChild.textContent !== name) row.firstChild.textContent = name;
    if (row.lastChild.textContent !== value) row.lastChild.textContent = value;
    row.classList.toggle('local', local);
    row.classList.toggle('open-seat', open);
    row.style.setProperty('--driver', color ?? 'transparent');
    row.style.setProperty('--progress', progress);
  });
}
