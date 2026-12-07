import { createEngine, getProgress, handleKey } from './typingEngine.js';

export function buildTimeline(text, log) {
  const timeline = [{ time: 0, progress: 0 }];
  const startTime = log[0]?.timestamp;
  let state = createEngine(text);

  for (const { key, timestamp } of log) {
    state = handleKey(state, key, timestamp);
    timeline.push({ time: timestamp - startTime, progress: getProgress(state) });
  }

  return timeline;
}

export function progressAt(timeline, elapsedMs) {
  let low = 0;
  let high = timeline.length;

  // Find the first point after the requested time, including ties at the first key.
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (timeline[middle].time <= elapsedMs) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  return timeline[low - 1]?.progress ?? 0;
}

export function isBetterRun(existing, candidate) {
  return existing == null || candidate.duration < existing.duration;
}
