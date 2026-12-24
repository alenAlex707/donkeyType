import * as THREE from 'three';
import { getTrackPoint } from './circuit.js';
import { mergeMeshes } from './mergeMeshes.js';

const up = new THREE.Vector3(0, 1, 0);
const sideways = new THREE.Vector3();

const axles = [-0.95, 0.95];
const wheelRadius = 0.34;

function createBodyShell() {
  // Draw the side of the car, with an arch over each wheel, then stretch it across the width.
  const side = new THREE.Shape();
  side.moveTo(1.44, 0.24);
  side.lineTo(1.5, 0.52);
  side.lineTo(1.4, 0.65);
  side.lineTo(0.62, 0.79);
  side.lineTo(-1.36, 0.83);
  side.lineTo(-1.5, 0.72);
  side.lineTo(-1.45, 0.24);
  for (const axle of axles) {
    side.lineTo(axle - 0.41, 0.24);
    side.absarc(axle, 0.33, 0.41, Math.PI, 0, true);
    side.lineTo(axle + 0.41, 0.24);
  }
  const width = 1.36;
  return new THREE.ExtrudeGeometry(side, {
    depth: width, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3, curveSegments: 14,
  }).rotateY(-Math.PI / 2).translate(width / 2, 0, 0);
}

function createCabin() {
  const cabin = new THREE.BoxGeometry(1.32, 0.44, 1.95);
  const positions = cabin.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    if (positions.getY(i) < 0) continue;
    // Pull in the top edge to slope the windscreen, the side glass and the rear hatch.
    const front = positions.getZ(i) > 0;
    positions.setX(i, positions.getX(i) * 0.8);
    positions.setZ(i, positions.getZ(i) + (front ? -0.55 : 0.2));
  }
  cabin.computeVertexNormals();
  return cabin;
}

function createDoorNumber(background) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 96;
  const context = canvas.getContext('2d');
  context.fillStyle = background;
  context.fillRect(0, 0, 128, 96);
  context.fillStyle = '#17151c';
  context.font = 'italic 900 84px system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('42', 62, 52);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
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
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4.2), new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false,
  }));
  shadow.position.y = 0.014;
  shadow.rotation.x = -Math.PI / 2;
  return shadow;
}

function createWheel({ side, rubber, rims, carbon }) {
  // The outer group steers and the inner one rolls, so the two rotations stay independent.
  const steering = new THREE.Group();
  const rolling = new THREE.Group();
  steering.add(rolling);
  const radius = wheelRadius;
  const thickness = 0.25;

  function disc(size, depth, material, x) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(size, size, depth, 26), material);
    mesh.rotation.z = Math.PI / 2;
    mesh.position.x = x;
    rolling.add(mesh);
  }

  const face = side * thickness / 2;
  disc(radius, thickness, rubber, 0);
  disc(radius * 0.7, 0.014, carbon, face);
  disc(radius * 0.2, 0.05, rims, face);
  // Spokes make the rolling visible. A plain disc looks the same at every angle.
  for (let spoke = 0; spoke < 4; spoke++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.035, radius * 1.36, radius * 0.15), rims);
    bar.position.x = face;
    bar.rotation.x = spoke * Math.PI / 4;
    rolling.add(bar);
  }
  mergeMeshes(rolling);
  return { steering, rolling, radius };
}

export function createCar({ color = 0xe4261f, ghost = false } = {}) {
  const car = new THREE.Group();
  car.name = ghost ? 'Ghost car' : 'Rally car';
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
  const rims = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, metalness: 0.1, roughness: 0.4, ...translucency });
  const glass = new THREE.MeshStandardMaterial({ color: ghost ? 0x2f7f9f : 0x10131c, roughness: 0.12, metalness: 0.4, ...translucency });
  const flap = new THREE.MeshStandardMaterial({ color: ghost ? 0x89dfff : 0xf4c430, roughness: 0.8, ...translucency });

  function add(geometry, material, x, y, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    chassis.add(mesh);
    return mesh;
  }

  function plate(material, width, height, depth, x, y, z) {
    return add(new THREE.BoxGeometry(width, height, depth), material, x, y, z);
  }

  add(createBodyShell(), paint, 0, 0, 0);
  // Fill the space between the wheels so daylight doesn't show through the arches.
  plate(carbon, 1, 0.42, 2.7, 0, 0.42, 0);
  add(createCabin(), glass, 0, 1.03, -0.27);
  plate(paint, 1.07, 0.05, 1.22, 0, 1.26, -0.44);
  plate(accent, 0.36, 0.014, 1.2, 0, 1.29, -0.44);
  plate(accent, 0.36, 0.02, 0.76, 0, 0.775, 1.01).rotation.x = 0.177;
  plate(carbon, 0.34, 0.1, 0.3, 0, 1.33, -0.1);

  // Rally cars carry a tall wing and a pod of extra lamps on the hood.
  plate(paint, 1.42, 0.05, 0.36, 0, 1.36, -1.42);
  plate(accent, 1.42, 0.09, 0.03, 0, 1.4, -1.6);
  plate(carbon, 1.5, 0.11, 0.12, 0, 0.3, 1.5);
  plate(carbon, 1.4, 0.11, 0.1, 0, 0.32, -1.5);

  // Brightness above 1 lets the lamps glow through the bloom pass.
  function lampMaterial(color, strength) {
    return new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(ghost ? 1 : strength), ...translucency });
  }
  const headlamp = lampMaterial(ghost ? 0x9be8ff : 0xfff2d2, 1.5);
  const taillight = lampMaterial(ghost ? 0x79ddff : 0xff1410, 1.15);
  const door = new THREE.MeshStandardMaterial({ map: createDoorNumber(ghost ? '#89dfff' : '#fff4e2'), ...translucency });
  for (const x of [-0.42, -0.14, 0.14, 0.42]) {
    add(new THREE.CylinderGeometry(0.12, 0.09, 0.13, 16), carbon, x, 0.77, 1.4).rotation.x = Math.PI / 2;
    add(new THREE.CircleGeometry(0.1, 16), headlamp, x, 0.77, 1.468);
  }

  for (const side of [-1, 1]) {
    plate(headlamp, 0.3, 0.13, 0.05, side * 0.53, 0.55, 1.54);
    plate(taillight, 0.26, 0.14, 0.05, side * 0.55, 0.66, -1.54);
    plate(carbon, 0.05, 0.36, 0.42, side * 0.7, 1.24, -1.42);
    plate(carbon, 0.07, 0.4, 0.12, side * 0.36, 1.16, -1.36);
    plate(carbon, 0.1, 0.09, 0.09, side * 0.24, 0.3, -1.56);
    plate(paint, 0.16, 0.11, 0.08, side * 0.76, 0.94, 0.42);
    // The side glass leans inwards, so its pillars have to lean with it.
    for (const [z, depth] of [[-0.2, 0.09], [-0.88, 0.2]]) {
      plate(paint, 0.03, 0.45, depth, side * 0.6, 1.03, z).rotation.z = side * 0.29;
    }
    const number = add(new THREE.PlaneGeometry(0.46, 0.34), door, side * 0.752, 0.56, -0.02);
    number.rotation.y = side * Math.PI / 2;

    for (const z of axles) {
      const wheel = createWheel({ side, rubber, rims, carbon });
      wheel.steering.position.set(side * 0.68, wheelRadius, z);
      wheel.steers = z > 0;
      wheels.push(wheel);
      body.add(wheel.steering);
      plate(flap, 0.25, 0.27, 0.025, side * 0.66, 0.24, z - 0.45);
    }
  }

  mergeMeshes(chassis);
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
