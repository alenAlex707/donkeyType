import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getTrackPoint, roadWidth, seededRandom } from './circuit.js';

const boardColors = [['#e4261f', '#fff4e2'], ['#152238', '#7fdcff'], ['#f4c430', '#1b1a20'], ['#f3eee4', '#1b1a20']];
const slogans = ['QWERTY', 'HOME ROW', 'CAPS LOCK', 'SPACEBAR'];

function paint(geometry, color) {
  // Baking color into each part lets a whole tree or lamp draw as one object.
  const part = geometry.index ? geometry.toNonIndexed() : geometry;
  const shade = new THREE.Color(color);
  const colors = new Float32Array(part.getAttribute('position').count * 3);
  for (let i = 0; i < colors.length; i += 3) shade.toArray(colors, i);
  part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  part.deleteAttribute('uv');
  return part;
}

function instance(geometry, material, matrices) {
  const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
  mesh.castShadow = true;
  return mesh;
}

function createPine() {
  const parts = [paint(new THREE.CylinderGeometry(0.13, 0.19, 1, 6).translate(0, 0.5, 0), 0x5b4234)];
  for (const [y, radius, color] of [[1.5, 1.25, 0x2c5340], [2.45, 0.98, 0x346047], [3.3, 0.65, 0x40704f]]) {
    parts.push(paint(new THREE.ConeGeometry(radius, 1.6, 8).translate(0, y, 0), color));
  }
  return mergeGeometries(parts);
}

function createRoundTree() {
  const parts = [paint(new THREE.CylinderGeometry(0.13, 0.2, 1.6, 6).translate(0, 0.8, 0), 0x67493a)];
  for (const [x, y, z, radius, color] of [[0, 2.4, 0, 1.15, 0xc4693a], [0.6, 1.95, 0.3, 0.75, 0xb25732],
    [-0.55, 2.05, -0.3, 0.8, 0xd58443]]) {
    parts.push(paint(new THREE.IcosahedronGeometry(radius, 1).translate(x, y, z), color));
  }
  return mergeGeometries(parts);
}

function createGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, '#fff');
  gradient.addColorStop(0.5, '#555');
  gradient.addColorStop(1, '#000');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export function distanceToCircuit(samples, x, z) {
  return Math.min(...samples.map(({ position }) => Math.hypot(position.x - x, position.z - z)));
}

function createForest(samples, keepOut) {
  const random = seededRandom(7);
  const pines = [];
  const rounds = [];
  const placement = new THREE.Object3D();
  for (let attempt = 0; attempt < 620; attempt++) {
    const angle = random() * Math.PI * 2;
    // The square root spreads points evenly instead of crowding the center.
    const radius = Math.sqrt(random()) * 63;
    const [x, z] = [Math.cos(angle) * radius, Math.sin(angle) * radius];
    if (Math.hypot(x - keepOut.x, z - keepOut.z) < 15 || distanceToCircuit(samples, x, z) < 10) continue;
    placement.position.set(x, -0.05, z);
    placement.rotation.y = random() * Math.PI * 2;
    placement.scale.setScalar(0.75 + random() * 0.75);
    placement.updateMatrix();
    (random() < 0.7 ? pines : rounds).push(placement.matrix.clone());
  }
  const foliage = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 });
  return [instance(createPine(), foliage, pines), instance(createRoundTree(), foliage, rounds)];
}

function besideTrack(circuit, samples, progress, offset, clearance) {
  const { position, tangent } = getTrackPoint(circuit, progress);
  const x = position.x - tangent.z * offset;
  const z = position.z + tangent.x * offset;
  // Another part of the lap can pass close by, so check against the whole circuit.
  if (distanceToCircuit(samples, x, z) < clearance) return null;
  const place = new THREE.Object3D();
  place.position.set(x, 0, z);
  place.rotation.y = Math.atan2(tangent.x, tangent.z);
  return place;
}

function createBoards(circuit, samples) {
  const boards = new THREE.Group();
  const backing = new THREE.MeshStandardMaterial({ color: 0x272b36, roughness: 0.7 });
  const faces = slogans.map((slogan, i) => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const context = canvas.getContext('2d');
    const [background, foreground] = boardColors[i];
    context.fillStyle = background;
    context.fillRect(0, 0, 512, 128);
    context.fillStyle = foreground;
    context.font = 'italic 900 82px system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(slogan, 256, 69, 470);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map, roughness: 0.6 });
  });

  for (let i = 0; i < 18; i++) {
    const side = i % 2 ? 1 : -1;
    const place = besideTrack(circuit, samples, (i + 0.5) / 18, side * (roadWidth / 2 + 3.6), roadWidth / 2 + 3.4);
    if (!place) continue;
    // Angle each board towards approaching cars so it can be read in time.
    place.rotation.y += side * (Math.PI / 2 + 0.5);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), faces[i % faces.length]);
    face.position.set(0, 1.15, 0.07);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.3, 0.1), backing);
    frame.position.y = 1.15;
    frame.castShadow = true;
    place.add(face, frame);
    for (const x of [-1.8, 1.8]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 0.1), backing);
      leg.position.set(x, 0.3, 0);
      place.add(leg);
    }
    boards.add(place);
  }
  return boards;
}

function createFloodlights(circuit, samples) {
  const matrices = [];
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? -1 : 1;
    const place = besideTrack(circuit, samples, i / 14 + 0.045, side * (roadWidth / 2 + 2.4), roadWidth / 2 + 2.2);
    if (!place) continue;
    // Local x points left of travel, so turn the lamps to face the road on either side.
    if (side < 0) place.rotation.y += Math.PI;
    place.updateMatrix();
    matrices.push(place.matrix);
  }
  const poleMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.4, roughness: 0.5 });
  const pole = mergeGeometries([
    paint(new THREE.CylinderGeometry(0.07, 0.12, 6.4, 8).translate(0, 3.2, 0), 0x4a5163),
    paint(new THREE.BoxGeometry(1.2, 0.1, 0.1).translate(0.5, 6.35, 0), 0x4a5163),
    paint(new THREE.BoxGeometry(0.55, 0.16, 1.5).translate(1, 6.3, 0), 0x333947),
  ]);
  const lamp = new THREE.BoxGeometry(0.45, 0.05, 1.35).translate(1, 6.2, 0);
  const lamps = instance(lamp, new THREE.MeshBasicMaterial(), matrices);
  lamps.name = 'Lamps';
  lamps.castShadow = false;

  // Fourteen real lights would be slow, so paint a soft pool on the road under each lamp.
  const pool = new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2).translate(5.5, 0.032, 0);
  const pools = instance(pool, new THREE.MeshBasicMaterial({
    map: createGlowTexture(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false,
  }), matrices);
  pools.name = 'Lamp pools';
  pools.castShadow = false;
  return [instance(pole, poleMaterial, matrices), lamps, pools];
}

export function setLamps(track, strength) {
  // Values above 1 make a lit lamp glow through the bloom pass.
  track.getObjectByName('Lamps').material.color.setRGB(0.5 + strength * 3.5, 0.5 + strength * 2.6, 0.5 + strength * 1.5);
  const pools = track.getObjectByName('Lamp pools');
  pools.visible = strength > 0;
  pools.material.color.setRGB(0.36 * strength, 0.29 * strength, 0.2 * strength);
}

export function createScenery(circuit, grandstand) {
  const samples = Array.from({ length: 160 }, (_, i) => getTrackPoint(circuit, i / 160));
  const scenery = new THREE.Group();
  scenery.add(
    ...createForest(samples, grandstand.position),
    ...createFloodlights(circuit, samples),
    createBoards(circuit, samples),
  );
  return scenery;
}
