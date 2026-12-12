import * as THREE from 'three';
import { getTrackPoint } from './circuit.js';

const up = new THREE.Vector3(0, 1, 0);
const sideways = new THREE.Vector3();

export function createCar({ color = 0xea802c, ghost = false } = {}) {
  const car = new THREE.Group();
  // A ghost should leave the track and the solid car visible through its body.
  const material = ghost ? { transparent: true, opacity: 0.42, depthWrite: false } : {};
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.48, 2.65),
    new THREE.MeshStandardMaterial({ color, ...material }),
  );
  body.position.y = 0.26;

  // Moving the cabin back makes the longer hood identify the front (+Z).
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.55, 1.24),
    new THREE.MeshStandardMaterial({ color: ghost ? color : 0x344c61, ...material }),
  );
  cabin.position.set(0, 0.75, -0.28);

  car.add(body, cabin);
  return car;
}

export function updateCar(car, circuit, t, lateralOffset = 0) {
  const { position, tangent } = getTrackPoint(circuit, t);
  // A tangent-relative offset keeps the ghost alongside the player through turns.
  sideways.crossVectors(up, tangent).normalize();
  car.position.copy(position).addScaledVector(sideways, lateralOffset);

  // Aim along the tangent so the hood points in the direction of travel.
  car.lookAt(position.copy(car.position).add(tangent));
}
