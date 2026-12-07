import * as THREE from 'three';
import { smoothTowards } from './smoothing.js';
import { tuning } from './tuning.js';

export function createSpeedEffects(camera) {
  const unshakenPosition = new THREE.Vector3();
  const shakeDirection = new THREE.Vector2();
  let previousProgress = 0;
  let speed = 0;
  let elapsed = 0;
  let shakeSample = -1;

  function apply(progress, delta) {
    if (progress === 0) {
      // A snap to the start should look stationary on the same frame.
      speed = 0;
    } else if (delta > 0) {
      const normalized = Math.min(1, Math.abs(progress - previousProgress) / delta / tuning.referenceSpeed);
      speed = smoothTowards(speed, normalized, tuning.speedRate, delta);
      if (normalized === 0 && speed < 0.0001) speed = 0;
    }
    previousProgress = progress;
    elapsed += delta;

    const fov = THREE.MathUtils.lerp(tuning.baseFov, tuning.maxFov, speed);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    unshakenPosition.copy(camera.position);
    if (speed <= tuning.shakeThreshold) return;

    // Sample shake at a fixed cadence so it doesn't buzz faster on faster displays.
    const sample = Math.floor(elapsed * tuning.shakeFrequency);
    if (sample !== shakeSample) {
      shakeSample = sample;
      shakeDirection.set(THREE.MathUtils.randFloatSpread(2), THREE.MathUtils.randFloatSpread(2));
    }

    const strength = tuning.shakeStrength * (speed - tuning.shakeThreshold) / (1 - tuning.shakeThreshold);
    camera.translateX(shakeDirection.x * strength);
    camera.translateY(shakeDirection.y * strength);
  }

  function clearShake() {
    // Restore the chase position so the next frame can't inherit any shake.
    camera.position.copy(unshakenPosition);
  }

  return { apply, clearShake };
}
