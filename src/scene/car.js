import * as THREE from 'three';
import { getTrackPoint } from './circuit.js';

const up = new THREE.Vector3(0, 1, 0);
const sideways = new THREE.Vector3();

function taperedBody(sections) {
  const vertices = [];
  const indices = [];
  for (const [z, width, bottom, top] of sections) {
    const shoulder = (top + bottom) / 2;
    vertices.push(-width, bottom, z, width, bottom, z, width, shoulder, z,
      width * 0.69, top, z, -width * 0.69, top, z, -width, shoulder, z);
  }
  for (let ring = 0; ring < sections.length - 1; ring++) {
    for (let side = 0; side < 6; side++) {
      const a = ring * 6 + side;
      const b = ring * 6 + (side + 1) % 6;
      indices.push(a, b, a + 6, b, b + 6, a + 6);
    }
  }
  const last = (sections.length - 1) * 6;
  for (let side = 1; side < 5; side++) indices.push(0, side + 1, side, last, last + side, last + side + 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createContactShadow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(32, 32, 4, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(8, 6, 14, 0.75)');
  gradient.addColorStop(1, 'rgba(8, 6, 14, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);

  // The sun's shadow falls to one side, so a soft patch keeps the car grounded.
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 4.1), new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false,
  }));
  shadow.position.y = 0.014;
  shadow.rotation.x = -Math.PI / 2;
  return shadow;
}

function createWheel({ radius, thickness, side, rubber, rims, carbon, stripe }) {
  // The outer group steers and the inner one rolls, so the two rotations stay independent.
  const steering = new THREE.Group();
  const rolling = new THREE.Group();
  steering.add(rolling);

  function disc(geometry, material, x) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.z = Math.PI / 2;
    mesh.position.x = x;
    rolling.add(mesh);
  }

  const face = side * thickness / 2;
  disc(new THREE.CylinderGeometry(radius, radius, thickness, 28), rubber, 0);
  disc(new THREE.CylinderGeometry(radius * 0.86, radius * 0.86, 0.012, 28), stripe, face);
  disc(new THREE.CylinderGeometry(radius * 0.77, radius * 0.77, 0.018, 28), rubber, face);
  disc(new THREE.CylinderGeometry(radius * 0.59, radius * 0.59, 0.026, 20), carbon, face);
  disc(new THREE.CylinderGeometry(radius * 0.17, radius * 0.17, 0.06, 12), stripe, face);
  // Spokes make the rolling visible. A plain disc looks the same at every angle.
  for (let spoke = 0; spoke < 3; spoke++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.044, radius * 1.14, radius * 0.13), rims);
    bar.position.x = face;
    bar.rotation.x = spoke * Math.PI / 3;
    rolling.add(bar);
  }
  return { steering, rolling, radius };
}

export function createCar({ color = 0xe4261f, ghost = false } = {}) {
  const car = new THREE.Group();
  car.name = ghost ? 'Ghost car' : 'Open-wheel racer';
  // The chassis leans on its own while the wheels stay planted on the road.
  const chassis = new THREE.Group();
  const wheels = [];
  // Drifting turns the body, while the car group keeps facing along the track for the camera.
  const body = new THREE.Group();
  body.add(chassis);
  car.add(body);

  // Keep transparent ghost parts from writing over the circuit or the local car.
  const translucency = ghost ? { transparent: true, opacity: 0.34, depthWrite: false } : {};
  const paint = ghost
    ? new THREE.MeshStandardMaterial({ color, emissive: 0x1c6f96, ...translucency })
    : new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 });
  const carbon = new THREE.MeshStandardMaterial({ color: ghost ? 0x3d8ca9 : 0x181f2b, roughness: 0.5, ...translucency });
  const accent = new THREE.MeshStandardMaterial({ color: ghost ? 0x89dfff : 0xf9edd9, roughness: 0.4, ...translucency });
  const rubber = new THREE.MeshStandardMaterial({ color: ghost ? 0x315b73 : 0x15161c, roughness: 0.9, ...translucency });
  const rims = new THREE.MeshStandardMaterial({ color: 0xb4bcc8, metalness: 0.8, roughness: 0.28, ...translucency });
  const stripe = new THREE.MeshStandardMaterial({ color: ghost ? 0x89dfff : 0xf4c430, roughness: 0.7, ...translucency });

  function add(geometry, material, x, y, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    chassis.add(mesh);
    return mesh;
  }

  function plate(material, width, height, depth, x, y, z) {
    return add(new THREE.BoxGeometry(width, height, depth), material, x, y, z);
  }

  add(taperedBody([[-1.43, 0.23, 0.12, 0.35], [-0.75, 0.53, 0.11, 0.55],
    [-0.22, 0.58, 0.11, 0.49], [0.27, 0.34, 0.15, 0.43], [1.55, 0.13, 0.19, 0.27]]), paint, 0, 0, 0);
  plate(carbon, 1.22, 0.07, 1.48, 0, 0.13, -0.32);
  plate(accent, 0.14, 0.018, 0.62, 0, 0.41, 0.42).rotation.x = 0.14;

  // A raised airbox and fin draw the eye from the helmet back to the rear wing.
  add(taperedBody([[-1.3, 0.03, 0.35, 0.56], [-0.86, 0.06, 0.4, 0.68], [-0.5, 0.1, 0.42, 0.75]]), paint, 0, 0, 0);
  plate(carbon, 0.13, 0.1, 0.02, 0, 0.67, -0.49);

  // The low nose, exposed wheels and two wing assemblies establish the silhouette.
  plate(carbon, 1.76, 0.065, 0.33, 0, 0.18, 1.5);
  plate(paint, 1.67, 0.06, 0.19, 0, 0.25, 1.56);
  plate(carbon, 0.22, 0.36, 0.29, 0, 0.42, -1.4);
  plate(paint, 1.48, 0.065, 0.27, 0, 0.71, -1.46);
  plate(accent, 1.39, 0.035, 0.17, 0, 0.78, -1.48);
  // Brightness above 1 lets the rear light glow through the bloom pass.
  const rearLight = new THREE.Color(ghost ? 0x79ddff : 0xff2a22).multiplyScalar(ghost ? 1 : 3);
  plate(new THREE.MeshBasicMaterial({ color: rearLight, ...translucency }), 0.13, 0.08, 0.035, 0, 0.31, -1.56);

  for (const side of [-1, 1]) {
    plate(carbon, 0.08, 0.19, 0.39, side * 0.84, 0.24, 1.5);
    plate(carbon, 0.075, 0.27, 0.31, side * 0.72, 0.66, -1.46);
    plate(accent, 0.12, 0.027, 0.64, side * 0.39, 0.50, -0.39).rotation.x = -0.10;
    plate(carbon, 1.51, 0.055, 0.08, 0, 0.29, side * 0.99);
    for (const z of [-1.01, 0.96]) {
      const rear = z < 0;
      const radius = rear ? 0.34 : 0.30;
      const wheel = createWheel({ radius, thickness: rear ? 0.31 : 0.24, side, rubber, rims, carbon, stripe });
      wheel.steering.position.set(side * 0.77, radius, z);
      wheel.steers = !rear;
      wheels.push(wheel);
      body.add(wheel.steering);
    }
  }

  plate(carbon, 0.43, 0.12, 0.47, 0, 0.5, -0.27);
  add(new THREE.SphereGeometry(0.15, 20, 14), accent, 0, 0.62, -0.31);
  const halo = add(new THREE.TorusGeometry(0.23, 0.024, 8, 24), carbon, 0, 0.68, -0.24);
  halo.rotation.x = Math.PI / 2;
  halo.scale.set(0.87, 1.34, 1);
  plate(carbon, 0.042, 0.19, 0.045, 0, 0.59, 0.055);

  if (!ghost) {
    car.traverse((object) => { object.castShadow = object.isMesh === true; });
    body.add(createContactShadow());
  }
  car.userData = { body, chassis, wheels, motion: null };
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
