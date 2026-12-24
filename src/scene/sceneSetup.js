import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createHills } from './circuitDetails.js';
import { createFrameMonitor } from './quality.js';
import { createSky, createSkyReflections, paintSky } from './sky.js';
import { tuning } from './tuning.js';

const shadowReach = 22;
const pixelBudget = 1_400_000;
const dashboardShift = 0.07;

function createSun() {
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, {
    left: -shadowReach, right: shadowReach, top: shadowReach, bottom: -shadowReach, near: 1, far: 130,
  });
  return sun;
}

export function setupScene(canvas) {
  // The scene holds the objects and lights that the renderer draws.
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xffffff, 45, 190);
  const sky = createSky();
  scene.add(sky, createHills());

  // Perspective gives the track a sense of depth.
  const camera = new THREE.PerspectiveCamera(tuning.baseFov, 1, 0.2, 400);
  scene.add(camera);

  // The renderer draws the camera's view into the page's canvas.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  scene.environmentIntensity = 0.65;

  const sun = createSun();
  const ambient = new THREE.HemisphereLight();
  scene.add(ambient, sun, sun.target);
  const sunDirection = new THREE.Vector3();
  let reflections;

  // Bloom needs brightness above 1, which only a half-float buffer can store.
  // Rendering off screen bypasses the canvas's antialiasing, so request samples here.
  const composer = new EffectComposer(renderer,
    new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 2 }));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), tuning.bloomStrength, 0.55, 1);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let maxPixelRatio = 1.5;
  let postProcessing = true;

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;

    // Match the camera to the viewport to keep objects in proportion.
    camera.aspect = width / height;
    // Slide the picture up so the dashboard at the bottom doesn't hide the car.
    camera.setViewOffset(width, height, 0, height * dashboardShift, width, height);

    // Spend extra sharpness only while the window is small enough to afford it, so
    // going full screen doesn't slow the game down. CSS controls the display size.
    const affordable = Math.max(1, Math.sqrt(pixelBudget / (width * height)));
    const pixelRatio = Math.min(window.devicePixelRatio, maxPixelRatio, affordable);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(width, height);
    // Glow is blurry anyway, so a third of the resolution looks the same for a ninth of the work.
    bloom.setSize(width * pixelRatio / 3, height * pixelRatio / 3);
  }

  // Give up sharpness first, then the glow, then the shadows.
  const reductions = [
    () => { maxPixelRatio = 1; resize(); },
    () => { postProcessing = false; },
    () => { sun.castShadow = false; },
  ];
  const recordFrame = createFrameMonitor(() => reductions.shift()?.());

  function setDaylight(daylight) {
    paintSky(sky, daylight);
    scene.fog.color.copy(daylight.fog);
    sun.color.copy(daylight.light);
    sun.intensity = daylight.lightPower;
    sunDirection.copy(daylight.direction);
    ambient.color.copy(daylight.ambient);
    // Light bounced up from the ground picks up some of the horizon's color.
    ambient.groundColor.copy(daylight.horizon).multiplyScalar(0.4);
    ambient.intensity = daylight.ambientPower;
    reflections?.dispose();
    reflections = createSkyReflections(renderer, daylight);
    scene.environment = reflections.texture;
  }

  function render(focus, nitro, delta) {
    recordFrame(delta);
    // One sharp shadow map covers only the area near the car. Moving it in whole
    // steps stops shadow edges from crawling on every frame.
    sun.target.position.copy(focus).divideScalar(4).round().multiplyScalar(4);
    sun.position.copy(sun.target.position).addScaledVector(sunDirection, 65);
    sky.position.copy(camera.position);

    bloom.strength = tuning.bloomStrength + nitro * tuning.nitroBloom;
    if (postProcessing) composer.render(delta);
    else renderer.render(scene, camera);
  }

  window.addEventListener('resize', resize);
  resize();

  return { scene, camera, render, setDaylight };
}
