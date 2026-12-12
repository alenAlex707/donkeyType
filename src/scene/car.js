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

export function createCar({ color = 0xe43c36, ghost = false } = {}) {
  const car = new THREE.Group();
  car.name = ghost ? 'Ghost car' : 'Open-wheel racer';
  // Keep transparent ghost parts from writing over the circuit or the local car.
  const translucency = ghost ? { transparent: true, opacity: 0.34, depthWrite: false } : {};
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.37, metalness: 0.18, ...translucency });
  const carbon = new THREE.MeshStandardMaterial({ color: ghost ? 0x3d8ca9 : 0x181f2b, ...translucency });
  const accent = new THREE.MeshStandardMaterial({ color: ghost ? 0x89dfff : 0xf9edd9, ...translucency });
  const rubber = new THREE.MeshStandardMaterial({ color: ghost ? 0x315b73 : 0x131722, roughness: 0.95, ...translucency });
  const rims = new THREE.MeshStandardMaterial({ color: 0x929dae, metalness: 0.65, roughness: 0.32, ...translucency });

  function add(geometry, material, x, y, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    car.add(mesh);
    return mesh;
  }

  function plate(material, width, height, depth, x, y, z) {
    return add(new THREE.BoxGeometry(width, height, depth), material, x, y, z);
  }

  add(taperedBody([[-1.43, 0.23, 0.12, 0.35], [-0.75, 0.53, 0.11, 0.55],
    [-0.22, 0.58, 0.11, 0.49], [0.27, 0.34, 0.15, 0.43], [1.55, 0.13, 0.19, 0.27]]), paint, 0, 0, 0);
  plate(carbon, 1.22, 0.07, 1.48, 0, 0.13, -0.32);
  plate(accent, 0.14, 0.018, 0.62, 0, 0.41, 0.42).rotation.x = 0.14;

  // The low nose, exposed wheels and two wing assemblies establish the silhouette.
  plate(carbon, 1.76, 0.065, 0.33, 0, 0.18, 1.5);
  plate(paint, 1.67, 0.06, 0.19, 0, 0.25, 1.56);
  plate(carbon, 0.22, 0.36, 0.29, 0, 0.42, -1.4);
  plate(paint, 1.48, 0.065, 0.27, 0, 0.71, -1.46);
  plate(accent, 1.39, 0.035, 0.17, 0, 0.78, -1.48);
  plate(new THREE.MeshBasicMaterial({ color: ghost ? 0x79ddff : 0xff3c39, ...translucency }),
    0.13, 0.08, 0.035, 0, 0.31, -1.48);

  for (const side of [-1, 1]) {
    plate(carbon, 0.08, 0.19, 0.39, side * 0.84, 0.24, 1.5);
    plate(carbon, 0.075, 0.27, 0.31, side * 0.72, 0.66, -1.46);
    plate(accent, 0.12, 0.027, 0.64, side * 0.39, 0.50, -0.39).rotation.x = -0.10;
    plate(carbon, 1.51, 0.055, 0.08, 0, 0.29, side * 0.99);
    for (const z of [-1.01, 0.96]) {
      const rear = z < 0;
      const radius = rear ? 0.34 : 0.30;
      const thickness = rear ? 0.31 : 0.24;
      const x = side * 0.77;
      add(new THREE.CylinderGeometry(radius, radius, thickness, 24), rubber, x, radius, z).rotation.z = Math.PI / 2;
      add(new THREE.CylinderGeometry(radius * 0.59, radius * 0.59, 0.022, 18), rims,
        x + side * thickness / 2, radius, z).rotation.z = Math.PI / 2;
      add(new THREE.CylinderGeometry(radius * 0.23, radius * 0.23, 0.035, 12), carbon,
        x + side * (thickness / 2 + 0.016), radius, z).rotation.z = Math.PI / 2;
    }
  }

  plate(carbon, 0.43, 0.12, 0.47, 0, 0.5, -0.27);
  add(new THREE.SphereGeometry(0.15, 16, 10), accent, 0, 0.62, -0.31);
  const halo = add(new THREE.TorusGeometry(0.23, 0.024, 8, 24), carbon, 0, 0.68, -0.24);
  halo.rotation.x = Math.PI / 2;
  halo.scale.set(0.87, 1.34, 1);
  plate(carbon, 0.042, 0.19, 0.045, 0, 0.59, 0.055);

  if (!ghost) {
    const shadow = add(new THREE.CircleGeometry(1, 30),
      new THREE.MeshBasicMaterial({ color: 0x070c16, opacity: 0.28, transparent: true, depthWrite: false }), 0, 0.008, 0);
    shadow.scale.set(1.06, 1.78, 1);
    shadow.rotation.x = -Math.PI / 2;
  }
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
