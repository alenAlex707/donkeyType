import * as THREE from 'three';

export function setupScene(canvas) {
  // The scene holds the objects and lights that the renderer draws.
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x121822);

  // A perspective camera makes farther parts of the cube appear smaller.
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.z = 4;

  // The renderer draws the camera's view into the page's canvas.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });

  // Light from two colors helps distinguish the cube's faces as it turns.
  const light = new THREE.HemisphereLight(0xffffff, 0x334569, 2);
  light.position.set(3, 4, 5);
  scene.add(light);

  // Geometry gives the cube its shape, and the material responds to light.
  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x5b9aff }),
  );
  cube.rotation.set(0.3, 0.5, 0);
  scene.add(cube);

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;

    // Match the camera to the viewport so resizing never stretches the cube.
    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    // Cap pixel density to limit GPU work. CSS controls the display size.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
  }

  window.addEventListener('resize', resize);
  resize();

  let previousTime;

  // Redraw for each animation frame. Elapsed seconds keep rotation speed steady.
  function frame(time) {
    const deltaSeconds = (time - (previousTime ?? time)) / 1000;
    previousTime = time;

    cube.rotation.x += 0.6 * deltaSeconds;
    cube.rotation.y += 0.9 * deltaSeconds;
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
