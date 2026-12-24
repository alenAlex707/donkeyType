import * as THREE from 'three';
import { smoothTowards } from './smoothing.js';

const wheelbase = 1.9;
const teleportDistance = 6;
const driftPivot = 0.6; // Distance from the car's center forward to the point it slides around.
const heading = new THREE.Vector3();
const travel = new THREE.Vector3();

export const slideAngle = 0.13; // Beyond this the rear tyres smoke and leave marks.

// Wheel spin, steering and lean are all worked out from how the car just moved, so
// the player, the ghost and network opponents animate without sending extra data.
export function animateCar(car, delta) {
  const { body, chassis, wheels } = car.userData;
  car.getWorldDirection(heading);
  const yaw = Math.atan2(heading.x, heading.z);
  const last = car.userData.motion;
  const distance = last ? travel.subVectors(car.position, last.position).dot(heading) : 0;

  // A new race moves the car back to the grid, which is not driving.
  if (!last || Math.abs(distance) > teleportDistance) {
    chassis.rotation.set(0, 0, 0);
    chassis.position.y = 0;
    body.rotation.y = 0;
    body.position.set(0, 0, 0);
    car.userData.motion = { position: car.position.clone(), yaw, speed: 0, steer: 0, roll: 0, pitch: 0, drift: 0, travelled: 0 };
    return;
  }
  if (delta <= 0) return;

  const turn = Math.atan2(Math.sin(yaw - last.yaw), Math.cos(yaw - last.yaw));
  const curvature = Math.abs(distance) > 0.002 ? THREE.MathUtils.clamp(turn / distance, -0.2, 0.2) : 0;
  const speed = distance / delta;
  const acceleration = (speed - last.speed) / delta;
  const roll = THREE.MathUtils.clamp(curvature * speed * speed * 0.006, -0.12, 0.12);
  const pitch = THREE.MathUtils.clamp(acceleration * -0.0014, -0.03, 0.03);

  // The tail swings out further in tighter and faster corners, up to about 34 degrees.
  const grip = Math.min(1, Math.max(0, speed - 2) / 6);
  last.drift = smoothTowards(last.drift, THREE.MathUtils.clamp(curvature * grip * 6.4, -0.6, 0.6), 4.5, delta);
  // Drivers steer against a slide, so the front wheels keep pointing along the road.
  last.steer = smoothTowards(last.steer, Math.atan(curvature * wheelbase) * 1.8 - last.drift * 1.3, 9, delta);
  last.roll = smoothTowards(last.roll, roll, 7, delta);
  last.pitch = smoothTowards(last.pitch, pitch, 5, delta);
  last.speed = speed;
  last.yaw = yaw;
  last.position.copy(car.position);

  body.rotation.y = last.drift;
  body.position.set(-Math.sin(last.drift) * driftPivot, 0, (1 - Math.cos(last.drift)) * driftPivot);
  // Bumps depend on distance, so the car rocks over the road and sits still when parked.
  last.travelled += distance;
  const rough = Math.min(1, Math.abs(speed) / 9);
  chassis.position.y = rough * (0.022 * Math.sin(last.travelled * 2.7) + 0.014 * Math.sin(last.travelled * 6.1));
  const sway = rough * 0.013 * Math.sin(last.travelled * 3.9);
  chassis.rotation.set(last.pitch + rough * 0.012 * Math.sin(last.travelled * 4.6), 0, last.roll + sway);
  for (const { steering, rolling, radius, steers } of wheels) {
    rolling.rotation.x = (rolling.rotation.x + distance / radius) % (Math.PI * 2);
    if (steers) steering.rotation.y = last.steer;
  }
}
