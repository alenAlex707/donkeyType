export function smoothTowards(current, target, rate, delta) {
  // An exponential step preserves the response when a frame is split in two.
  return current + (target - current) * (1 - Math.exp(-rate * delta));
}

export function springTowards({ position, velocity }, target, rate, delta) {
  // Remembering velocity blends separate keystrokes into one steady motion. This is
  // the exact critically damped solution, so it settles without bouncing at any frame rate.
  const offset = position - target;
  const drive = velocity + rate * offset;
  const decay = Math.exp(-rate * delta);
  return {
    position: target + (offset + drive * delta) * decay,
    velocity: (velocity - rate * drive * delta) * decay,
  };
}
