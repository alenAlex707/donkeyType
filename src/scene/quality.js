const framesPerSample = 90;
const warmupSeconds = 2;
const slowFrameSeconds = 1 / 48;

// Reports when the machine is struggling so the renderer can shed expensive effects.
export function createFrameMonitor(onSlow) {
  let warmup = 0;
  let frames = 0;
  let total = 0;

  return function record(delta) {
    // Long gaps come from a hidden tab, and startup is slow while shaders compile.
    if (delta <= 0 || delta > 0.25) return;
    if (warmup < warmupSeconds) {
      warmup += delta;
      return;
    }
    frames++;
    total += delta;
    if (frames < framesPerSample) return;
    if (total / frames > slowFrameSeconds) {
      warmup = 0;
      onSlow();
    }
    frames = 0;
    total = 0;
  };
}
