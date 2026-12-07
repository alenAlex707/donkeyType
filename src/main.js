import { createCar, updateCar } from './scene/car.js';
import { setupScene } from './scene/sceneSetup.js';
import { createTrack } from './scene/track.js';

const { scene, camera, renderer } = setupScene(document.querySelector('canvas'));
scene.add(createTrack());

const car = createCar();
updateCar(car, 0);
scene.add(car);

function frame() {
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
