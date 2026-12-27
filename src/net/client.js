const statuses = ['lobby', 'countdown', 'racing', 'finished'];

function isPlayer(player) {
  return typeof player?.id === 'string' && typeof player.name === 'string';
}

function isProgress(progress) {
  return Number.isFinite(progress) && progress >= 0 && progress <= 1;
}

function isScore(player) {
  return isPlayer(player) && isProgress(player.progress) &&
    (player.rateLimited === undefined || typeof player.rateLimited === 'boolean') &&
    typeof player.finished === 'boolean' && Number.isFinite(player.netWpm) && player.netWpm >= 0 &&
    Number.isFinite(player.accuracy) && player.accuracy >= 0 && player.accuracy <= 1;
}

export function roomUrl(room) {
  const path = `/ws/${encodeURIComponent(room)}`;
  const override = import.meta.env.VITE_WS_URL;
  if (!override) return `ws://${location.hostname}:8000${path}`;

  const url = new URL(override);
  if (['/', '/ws', '/ws/'].includes(url.pathname)) url.pathname = path;
  return url.href;
}

export function connect(url, handlers) {
  const socket = new WebSocket(url);
  const routes = new Map([
    ['welcome', [handlers.onWelcome, ({ playerId, roomCode }) => (
      typeof playerId === 'string' && typeof roomCode === 'string'
    )]],
    ['refused', [handlers.onRefused, ({ reason }) => typeof reason === 'string']],
    ['roomState', [handlers.onRoomState, ({ status, players, passage, countdownMs, trackSeed }) => (
      statuses.includes(status) && Array.isArray(players) && players.every(isPlayer) &&
      (passage === null || (typeof passage?.id === 'string' && typeof passage.text === 'string')) &&
      Number.isFinite(countdownMs) && countdownMs >= 0 &&
      (trackSeed == null || (Number.isInteger(trackSeed) && trackSeed >= 0 && trackSeed <= 0xffffffff))
    )]],
    ['snapshot', [handlers.onSnapshot, ({ t, players }) => (
      Number.isFinite(t) && t >= 0 && Array.isArray(players) && players.every(isScore)
    )]],
    ['rateLimited', [handlers.onRateLimited, ({ progress }) => isProgress(progress)]],
    ['finished', [handlers.onFinished, ({ results }) => Array.isArray(results) && results.every((result) => (
      isScore(result) && (result.finishTime === null || Number.isFinite(result.finishTime))
    ))]],
  ]);

  socket.addEventListener('open', () => handlers.onOpen?.());
  socket.addEventListener('close', (event) => handlers.onClose?.(event));
  socket.addEventListener('message', ({ data }) => {
    let message;
    try {
      message = JSON.parse(data);
    } catch {
      return;
    }

    const route = routes.get(message?.type);
    if (route && route[1](message)) route[0]?.(message);
  });

  function send(message) {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  }

  return {
    join: (name, token) => send({ type: 'join', name, token }),
    start: () => send({ type: 'start' }),
    key: (key) => send({ type: 'key', key }),
    close: () => socket.close(1000),
  };
}
