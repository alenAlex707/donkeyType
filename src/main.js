import { setupScene } from './scene/sceneSetup.js';
import { createTrack } from './scene/track.js';

const { scene, camera, renderer } = setupScene(document.querySelector('canvas'));
scene.add(createTrack());

function frame() {
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
