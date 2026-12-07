export function smoothTowards(current, target, rate, delta) {
  // An exponential step preserves the response when a frame is split in two.
  return current + (target - current) * (1 - Math.exp(-rate * delta));
}
