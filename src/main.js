import { buildTimeline, progressAt } from './engine/replay.js';
import { createCar, updateCar } from './scene/car.js';
import { updateChaseCamera } from './scene/chaseCamera.js';
import { setupScene } from './scene/sceneSetup.js';
import { smoothTowards } from './scene/smoothing.js';
import { createSpeedEffects } from './scene/speedEffects.js';
import { createTrack } from './scene/track.js';
import { tuning } from './scene/tuning.js';
import { loadBestRun, saveRunIfBetter } from './storage/runStore.js';
import { getCurrentProgress, getRaceStartTime, mountTypingView } from './ui/typingView.js';

const { scene, camera, renderer } = setupScene(document.querySelector('canvas'));
const speedEffects = createSpeedEffects(camera);
scene.add(createTrack());

let displayedProgress = 0;
let ghostProgress = 0;
let ghostTimeline;
let resetPending = false;
let previousTime;

const car = createCar();
const ghost = createCar({ color: 0x79ddff, ghost: true });
scene.add(car, ghost);
updateCar(car, displayedProgress);
updateChaseCamera(camera, car);

function advanceProgress(current, target, delta) {
  const next = smoothTowards(current, target, tuning.progressRate, delta);

  // Settle exactly at the target instead of moving by smaller steps forever.
  return Math.abs(target - next) < tuning.progressEpsilon ? target : next;
}

function resetRace({ id, text }) {
  const bestRun = loadBestRun(id);
  ghostTimeline = bestRun?.text === text ? buildTimeline(text, bestRun.log) : [];
  ghost.visible = ghostTimeline.at(-1)?.progress === 1;
  resetPending = true;
  return ghost.visible ? bestRun : null;
}

function finishRace({ id, text }, run) {
  const saved = saveRunIfBetter(id, run);
  const bestRun = saved ? run : loadBestRun(id);
  return { saved, bestRun: bestRun?.text === text ? bestRun : null };
}

function frame(time) {
  const deltaSeconds = (time - (previousTime ?? time)) / 1000;
  previousTime = time;

  const targetProgress = getCurrentProgress();
  const reset = resetPending;
  resetPending = false;

  displayedProgress = reset ? 0 : advanceProgress(displayedProgress, targetProgress, deltaSeconds);
  updateCar(car, displayedProgress);

  if (reset) ghostProgress = 0;
  if (ghost.visible) {
    const startTime = getRaceStartTime();
    const target = startTime === null ? 0 : progressAt(ghostTimeline, time - startTime);
    if (!reset) ghostProgress = advanceProgress(ghostProgress, target, deltaSeconds);
    updateCar(ghost, ghostProgress, tuning.ghostLateralOffset);
  }

  updateChaseCamera(camera, car, reset ? Infinity : deltaSeconds);
  speedEffects.apply(displayedProgress, deltaSeconds);

  renderer.render(scene, camera);
  speedEffects.clearShake();
  requestAnimationFrame(frame);
}

mountTypingView({ onReset: resetRace, onFinish: finishRace });
requestAnimationFrame(frame);
