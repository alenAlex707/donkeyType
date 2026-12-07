import { isBetterRun } from '../engine/replay.js';

function runKey(passageId) {
  return `donkeytype:best:${passageId}`;
}

function isStoredRun(run) {
  if (typeof run?.text !== 'string' || run.text.length === 0 || !Array.isArray(run.log)) return false;
  if (!Number.isFinite(run.duration) || run.duration < 0) return false;
  if (!Number.isFinite(run.netWpm) || run.netWpm < 0) return false;
  if (run.log.length < run.text.length) return false;

  // Reject damaged entries before their timestamps reach the replay search.
  const validLog = run.log.every((event, index) => (
    typeof event?.key === 'string' && (event.key.length === 1 || event.key === 'Backspace') &&
    Number.isFinite(event.timestamp) && event.timestamp >= (run.log[index - 1]?.timestamp ?? 0)
  ));
  return validLog && run.log.at(-1).timestamp - run.log[0].timestamp === run.duration;
}

export function loadBestRun(passageId) {
  try {
    const stored = localStorage.getItem(runKey(passageId));
    const run = stored === null ? null : JSON.parse(stored);
    return isStoredRun(run) ? run : null;
  } catch {
    return null;
  }
}

export function saveRunIfBetter(passageId, run) {
  if (!isStoredRun(run)) return false;
  const previous = loadBestRun(passageId);
  // A best time is specific to the passage text even if an ID is retained after edits.
  const existing = previous?.text === run.text ? previous : null;
  if (!isBetterRun(existing, run)) return false;

  try {
    localStorage.setItem(runKey(passageId), JSON.stringify(run));
    return true;
  } catch {
    return false;
  }
}
