import { createCar, updateCar } from './scene/car.js';
import { updateChaseCamera } from './scene/chaseCamera.js';
import { setupScene } from './scene/sceneSetup.js';
import { createTrack } from './scene/track.js';
import { mountTypingView } from './ui/typingView.js';

const { scene, camera, renderer } = setupScene(document.querySelector('canvas'));
scene.add(createTrack());

const lapSeconds = 20;
let progress = 0;
let previousTime;

const car = createCar();
scene.add(car);
updateCar(car, progress);
updateChaseCamera(camera, car);

function frame(time) {
  const deltaSeconds = (time - (previousTime ?? time)) / 1000;
  previousTime = time;

  // Advance by elapsed time so every lap takes the same time at any refresh rate.
  progress = (progress + deltaSeconds / lapSeconds) % 1;
  updateCar(car, progress);
  updateChaseCamera(camera, car, deltaSeconds);

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
mountTypingView();
