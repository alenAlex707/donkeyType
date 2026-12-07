import * as THREE from 'three';

export function setupScene(canvas) {
  // The scene holds the objects and lights that the renderer draws.
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xb6c8d3);

  // Perspective gives the track a sense of depth.
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 38, 29);
  camera.lookAt(0, 0, 0);

  // The renderer draws the camera's view into the page's canvas.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });

  // Light from two colors helps distinguish surfaces as their angles change.
  const light = new THREE.HemisphereLight(0xffffff, 0x334569, 2);
  light.position.set(3, 4, 5);
  scene.add(light);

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
