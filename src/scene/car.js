import * as THREE from 'three';
import { getTrackPoint } from './track.js';

export function createCar() {
  const car = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.48, 2.65),
    new THREE.MeshStandardMaterial({ color: 0xea802c }),
  );
  body.position.y = 0.26;

  // Moving the cabin back makes the longer hood identify the front (+Z).
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.55, 1.24),
    new THREE.MeshStandardMaterial({ color: 0x344c61 }),
  );
  cabin.position.set(0, 0.75, -0.28);

  car.add(body, cabin);
  return car;
}

export function updateCar(car, t) {
  const { position, tangent } = getTrackPoint(t);
  car.position.copy(position);

  // Aim along the tangent so the hood points in the direction of travel.
  car.lookAt(position.add(tangent));
}
