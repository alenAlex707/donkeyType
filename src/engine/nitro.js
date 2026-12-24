export const chargeTimeMs = 6000;
export const pauseLimitMs = 1500;

export function createNitro() {
  return { cleanSince: null, lastKeyTime: null };
}

export function advanceNitro(nitro, previous, next, timestamp) {
  // Deleting is neither clean typing nor a new mistake.
  if (next.totalKeystrokes === previous.totalKeystrokes) return nitro;
  if (next.correctKeystrokes === previous.correctKeystrokes) return createNitro();

  const continuing = nitro.cleanSince !== null && timestamp - nitro.lastKeyTime <= pauseLimitMs;
  return { cleanSince: continuing ? nitro.cleanSince : timestamp, lastKeyTime: timestamp };
}

// Nitro fires when the charge reaches 1 and holds until a typo or a long pause.
export function getNitroCharge({ cleanSince, lastKeyTime }, now) {
  if (cleanSince === null || now - lastKeyTime > pauseLimitMs) return 0;
  // A frame's timestamp can be slightly older than a key pressed during that frame.
  return Math.min(1, Math.max(0, now - cleanSince) / chargeTimeMs);
}
