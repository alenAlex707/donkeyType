import * as THREE from 'three';

const forward = new THREE.Vector3();
const followPosition = new THREE.Vector3();
const lookTarget = new THREE.Vector3();

export function updateChaseCamera(camera, car, delta = Infinity) {
  car.getWorldDirection(forward);
  followPosition.copy(car.position).addScaledVector(forward, -6.4);
  followPosition.y += 3.05;

  // Exponential smoothing keeps the follow response steady across frame rates.
  // With no delta on startup, jump straight to the initial chase position.
  camera.position.lerp(followPosition, 1 - Math.exp(-6.5 * delta));

  // Looking ahead leaves room in the frame to see the upcoming turn.
  lookTarget.copy(car.position).addScaledVector(forward, 3.8);
  lookTarget.y += 0.45;
  camera.lookAt(lookTarget);
}
