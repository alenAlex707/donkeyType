const historyMs = 2000;
const syncAlpha = 0.1;

export function createTrack() {
  return [];
}

export function pushSnapshot(track, t, progress) {
  if (track.length && t <= track.at(-1).t) return;
  track.push({ t, progress });

  // Old points can't bracket the delayed render time during a live race.
  const firstRecent = track.findIndex((point) => point.t >= t - historyMs);
  if (firstRecent > 0) track.splice(0, firstRecent);
}

export function sampleAt(track, renderTimeMs) {
  if (!track.length) return 0;

  const right = track.findIndex((point) => point.t > renderTimeMs);
  if (right === -1) return track.at(-1).progress;
  if (right === 0) return track[0].progress;

  const before = track[right - 1];
  const after = track[right];
  const fraction = (renderTimeMs - before.t) / (after.t - before.t);
  return before.progress + (after.progress - before.progress) * fraction;
}

export function createClockSync() {
  return { offset: null };
}

export function updateClockSync(sync, localNowMs, serverT) {
  const offset = localNowMs - serverT;
  // Smooth out jitter in when snapshots reach the browser.
  sync.offset = sync.offset === null ? offset : sync.offset + (offset - sync.offset) * syncAlpha;
}

export function serverNow(sync, localNowMs) {
  return sync.offset === null ? 0 : localNowMs - sync.offset;
}
