const statuses = ['lobby', 'countdown', 'racing', 'finished'];

function isPlayer(player) {
  return typeof player?.id === 'string' && typeof player.name === 'string';
}

function isScore(player) {
  return isPlayer(player) && Number.isFinite(player.progress) && player.progress >= 0 && player.progress <= 1 &&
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
    ['welcome', [handlers.onWelcome, (message) => typeof message.playerId === 'string']],
    ['roomState', [handlers.onRoomState, ({ status, players, passage, countdownMs }) => (
      statuses.includes(status) && Array.isArray(players) && players.every(isPlayer) &&
      (passage === null || (typeof passage?.id === 'string' && typeof passage.text === 'string')) &&
      Number.isFinite(countdownMs) && countdownMs >= 0
    )]],
    ['snapshot', [handlers.onSnapshot, ({ t, players }) => (
      Number.isFinite(t) && t >= 0 && Array.isArray(players) && players.every(isScore)
    )]],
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
    join: (name) => send({ type: 'join', name }),
    start: () => send({ type: 'start' }),
    key: (key) => send({ type: 'key', key }),
    close: () => socket.close(1000),
  };
}
