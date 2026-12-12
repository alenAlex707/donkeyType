import * as THREE from 'three';
import { createHills } from './circuitDetails.js';
import { tuning } from './tuning.js';

export function setupScene(canvas) {
  // The scene holds the objects and lights that the renderer draws.
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xa2bdcf);
  scene.fog = new THREE.Fog(0xa2bdcf, 41, 123);
  scene.add(createHills());

  // Perspective gives the track a sense of depth.
  const camera = new THREE.PerspectiveCamera(tuning.baseFov, 1, 0.1, 140);

  // The renderer draws the camera's view into the page's canvas.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  // Light from two colors helps distinguish surfaces as their angles change.
  const light = new THREE.HemisphereLight(0xe0edff, 0x67625b, 1.7);
  const sun = new THREE.DirectionalLight(0xffe0bd, 2.3);
  sun.position.set(-26, 30, 18);
  scene.add(light, sun);

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;

    // Match the camera to the viewport to keep objects in proportion.
    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    // Cap pixel density to limit GPU work. CSS controls the display size.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
  }

  window.addEventListener('resize', resize);
  resize();

  return { scene, camera, renderer };
}
