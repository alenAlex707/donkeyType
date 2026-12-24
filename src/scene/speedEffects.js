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

  function apply(progress, delta, nitro, reducedMotion) {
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

    // Swinging the view is what causes motion sickness, so hold it still on request.
    const fov = reducedMotion ? tuning.baseFov
      : THREE.MathUtils.lerp(tuning.baseFov, tuning.maxFov, speed) + nitro * tuning.nitroFov;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    unshakenPosition.copy(camera.position);
    if (reducedMotion || (speed <= tuning.shakeThreshold && nitro < 0.01)) return;

    // Sample shake at a fixed cadence so it doesn't buzz faster on faster displays.
    const sample = Math.floor(elapsed * tuning.shakeFrequency);
    if (sample !== shakeSample) {
      shakeSample = sample;
      shakeDirection.set(THREE.MathUtils.randFloatSpread(2), THREE.MathUtils.randFloatSpread(2));
    }

    const speedShake = Math.max(0, speed - tuning.shakeThreshold) / (1 - tuning.shakeThreshold);
    const strength = tuning.shakeStrength * speedShake + tuning.nitroShake * nitro;
    camera.translateX(shakeDirection.x * strength);
    camera.translateY(shakeDirection.y * strength);
  }

  function clearShake() {
    // Restore the chase position so the next frame can't inherit any shake.
    camera.position.copy(unshakenPosition);
  }

  return { apply, clearShake };
}
