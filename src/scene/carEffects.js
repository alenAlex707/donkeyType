import * as THREE from 'three';
import { slideAngle } from './carMotion.js';
import { createGlowTexture } from './glowTexture.js';
import { createParticles } from './particles.js';
import { createSkidMarks } from './skidMarks.js';

const dustColor = new THREE.Color(0xf3dcbb);
const dust = { color: new THREE.Color(), size: 0.8, growth: 2.6, life: 1.3, alpha: 0.6, drag: 1.5, gravity: -0.35 };
const spark = { color: new THREE.Color(5, 2, 0.5), size: 0.055, life: 0.45, gravity: 9 };
const confettiColors = [0xff5a4d, 0xffc93c, 0x4dd6ff, 0xb18cff, 0xf7f3ea].map((color) => new THREE.Color(color));
const rearWheels = [[-0.68, 0.1, -1.15], [0.68, 0.1, -1.15]];
const spread = THREE.MathUtils.randFloatSpread;

function createFlame(radius, length, color) {
  // Point the cone backwards from the exhaust, with its base at the origin.
  const geometry = new THREE.ConeGeometry(radius, length, 16, 5, true);
  geometry.translate(0, length / 2, 0).rotateX(-Math.PI / 2);
  const positions = geometry.getAttribute('position');
  const colors = new Float32Array(positions.count * 3);
  for (let i = 0; i < positions.count; i++) {
    // Additive black is invisible, so darkening the tip makes the flame fade out.
    // Rounding can put the tip just past the end, and a negative base would give NaN.
    const fade = Math.max(0, 1 + positions.getZ(i) / length) ** 1.4;
    colors.set([color.r * fade, color.g * fade, color.b * fade], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    side: THREE.DoubleSide, fog: false,
  }));
}

export function createCarEffects(scene, car) {
  const { body } = car.userData;
  const particles = createParticles();
  const skidMarks = createSkidMarks(rearWheels.length);
  scene.add(particles.points, skidMarks.mesh);

  const flames = new THREE.Group();
  for (const side of [-1, 1]) {
    const flame = new THREE.Group();
    flame.add(createFlame(0.15, 1.5, new THREE.Color(0.05, 0.35, 2)), createFlame(0.08, 0.8, new THREE.Color(0.7, 1.1, 1.5)));
    flame.position.set(side * 0.24, 0.3, -1.58);
    flames.add(flame);
  }
  // The light stays in the scene at zero strength because adding one recompiles shaders.
  const glow = new THREE.PointLight(0x4aa8ff, 0, 9);
  glow.position.set(0, 0.7, -2.3);
  // Real headlights would relight every surface, so lay a beam on the road instead.
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(6, 13), new THREE.MeshBasicMaterial({
    map: createGlowTexture(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false,
  }));
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(0, 0.04, 7.2);
  body.add(flames, glow, beam);

  const position = new THREE.Vector3();
  const velocity = new THREE.Vector3();
  let elapsed = 0;
  let dustDue = 0;
  let sparksDue = 0;
  let wasBoosting = false;

  function puff(count) {
    for (let i = 0; i < count; i++) {
      body.localToWorld(position.set(...rearWheels[i % 2]));
      particles.emit(position, velocity.set(spread(1.6), 0.5 + Math.random() * 0.6, spread(1.6)), dust);
    }
  }

  function scatterSpark() {
    body.localToWorld(position.set(spread(0.7), 0.06, -1.3));
    body.getWorldDirection(velocity).multiplyScalar(-3 - Math.random() * 5);
    velocity.add({ x: spread(2.5), y: 1 + Math.random() * 2, z: spread(2.5) });
    particles.emit(position, velocity, spark);
  }

  function update(delta, nitro) {
    elapsed += delta;
    // Two unrelated frequencies keep the flicker from looking like a loop.
    const flicker = 0.88 + 0.08 * Math.sin(elapsed * 47) + 0.06 * Math.sin(elapsed * 83);
    flames.visible = nitro > 0.01;
    flames.scale.set(0.5 + nitro * 0.5, 0.5 + nitro * 0.5, Math.max(0.001, nitro * flicker));
    glow.intensity = nitro * flicker * 7;

    const boosting = nitro > 0.1;
    if (boosting && !wasBoosting) puff(26);
    wasBoosting = boosting;

    const { speed = 0, drift = 0 } = car.userData.motion ?? {};
    const sliding = Math.abs(drift) > slideAngle && speed > 2.5;
    rearWheels.forEach((wheel, i) => skidMarks.mark(i, body.localToWorld(position.set(...wheel)), sliding));
    // Carry fractions over so emission matches elapsed time, not the number of frames.
    dustDue += delta * (Math.min(1, speed / 12) * 55 + (sliding ? 130 * Math.abs(drift) : 0));
    sparksDue += speed > 2 ? delta * nitro * 34 : 0;
    const puffs = Math.min(12, Math.floor(dustDue));
    const sparks = Math.min(12, Math.floor(sparksDue));
    dustDue %= 1;
    sparksDue %= 1;
    puff(puffs);
    for (let i = 0; i < sparks; i++) scatterSpark();
    particles.update(delta);
  }

  function celebrate() {
    for (let i = 0; i < 260; i++) {
      car.localToWorld(position.set(i % 2 ? 3.6 : -3.6, 0.4, 3 + spread(2)));
      velocity.set(spread(5), 6 + Math.random() * 6, spread(5));
      particles.emit(position, velocity, {
        color: confettiColors[i % confettiColors.length], size: 0.14, life: 2.4 + Math.random() * 1.6, gravity: 5, drag: 0.9,
      });
    }
  }

  function setDaylight({ lightPower, light, lamps }) {
    // Particles ignore the scene's lights, so darken the dust by hand after sunset.
    dust.color.copy(dustColor).multiply(light).multiplyScalar(Math.min(1, lightPower / 2.6) ** 1.5);
    beam.material.color.setRGB(0.5 * lamps, 0.42 * lamps, 0.28 * lamps);
    beam.visible = lamps > 0;
  }

  function clear() {
    particles.clear();
    skidMarks.clear();
  }

  return { update, celebrate, setDaylight, clear };
}
