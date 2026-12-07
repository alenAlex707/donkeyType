import { createCar, updateCar } from './scene/car.js';
import { updateChaseCamera } from './scene/chaseCamera.js';
import { setupScene } from './scene/sceneSetup.js';
import { smoothTowards } from './scene/smoothing.js';
import { createSpeedEffects } from './scene/speedEffects.js';
import { createTrack } from './scene/track.js';
import { tuning } from './scene/tuning.js';
import { getCurrentProgress, mountTypingView } from './ui/typingView.js';

const { scene, camera, renderer } = setupScene(document.querySelector('canvas'));
const speedEffects = createSpeedEffects(camera);
scene.add(createTrack());

let displayedProgress = 0;
let resetPending = false;
let previousTime;

const car = createCar();
scene.add(car);
updateCar(car, displayedProgress);
updateChaseCamera(camera, car);

function frame(time) {
  const deltaSeconds = (time - (previousTime ?? time)) / 1000;
  previousTime = time;

  const targetProgress = getCurrentProgress();
  const reset = resetPending;
  resetPending = false;

  if (reset) {
    displayedProgress = 0;
  } else {
    displayedProgress = smoothTowards(displayedProgress, targetProgress, tuning.progressRate, deltaSeconds);

    // Settle exactly at the target instead of moving by smaller steps forever.
    if (Math.abs(targetProgress - displayedProgress) < tuning.progressEpsilon) {
      displayedProgress = targetProgress;
    }
  }

  updateCar(car, displayedProgress);
  updateChaseCamera(camera, car, reset ? Infinity : deltaSeconds);
  speedEffects.apply(displayedProgress, deltaSeconds);

  renderer.render(scene, camera);
  speedEffects.clearShake();
  requestAnimationFrame(frame);
}

mountTypingView(() => {
  resetPending = true;
});
requestAnimationFrame(frame);
