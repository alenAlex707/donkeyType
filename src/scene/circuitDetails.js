import * as THREE from 'three';
import { getTrackPoint, roadWidth, seededRandom } from './circuit.js';

function atTrack(circuit, progress, offset = 0) {
  const { position, tangent } = getTrackPoint(circuit, progress);
  const frame = new THREE.Group();
  frame.position.set(position.x - tangent.z * offset, 0, position.z + tangent.x * offset);
  frame.rotation.y = Math.atan2(tangent.x, tangent.z);
  return frame;
}

function addBox(group, material, width, height, length, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, length), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function gridProgress(circuit, distance) {
  // Keep the start structures on the straight when a layout turns early.
  return Math.min(distance, circuit.curves[0].getLength() * 0.78) / circuit.getLength();
}

export function createBarriers(samples, offset) {
  const height = 0.62;
  const blocks = 8; // Samples per painted block.
  const colors = [0xe2ddd5, 0xe2ddd5, 0xc8342a].map((color) => new THREE.Color(color));
  const cap = new THREE.Color(0x3a4152);
  const positions = [];
  const shades = [];

  function edge({ position, tangent }, distance, y) {
    return [position.x - tangent.z * distance, y, position.z + tangent.x * distance];
  }

  // Joining each cross-section to the next leaves no gaps on the outside of bends.
  const outer = offset + Math.sign(offset) * 0.22;
  const profile = [[offset, 0], [offset, height], [outer, height], [outer, 0]];
  samples.forEach((sample, i) => {
    const next = samples[(i + 1) % samples.length];
    for (let side = 0; side < 3; side++) {
      const [a, b] = [profile[side], profile[side + 1]];
      const corners = [edge(sample, ...a), edge(sample, ...b), edge(next, ...a), edge(next, ...b)];
      const color = side === 1 ? cap : colors[Math.floor(i / blocks) % colors.length];
      for (const corner of [0, 1, 2, 1, 3, 2]) {
        positions.push(...corners[corner]);
        shades.push(color.r, color.g, color.b);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  geometry.computeVertexNormals();
  const wall = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.75, side: THREE.DoubleSide,
  }));
  wall.castShadow = wall.receiveShadow = true;
  return wall;
}

export function createStartingGrid(circuit) {
  const grid = atTrack(circuit, 0);
  const white = new THREE.MeshStandardMaterial({ color: 0xf7f2e6 });
  const black = new THREE.MeshStandardMaterial({ color: 0x1e242d });
  const whiteSquare = roadWidth / 21;
  for (let column = 0; column < 20; column++) {
    for (let row = 0; row < 2; row++) {
      addBox(grid, (column + row) % 2 ? white : black, whiteSquare, 0.01, 0.19,
        (column - 9.5) * whiteSquare, 0.018, row * 0.19 - 0.095);
    }
  }

  const gantry = atTrack(circuit, gridProgress(circuit, 15));
  const structure = new THREE.MeshStandardMaterial({ color: 0x333f4b, metalness: 0.28, roughness: 0.49 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0x303741, emissive: 0x111923 });
  const trackEdge = roadWidth / 2 + 0.7;
  for (const side of [-1, 1]) {
    addBox(gantry, structure, 0.22, 2.55, 0.35, side * trackEdge, 1.27, 0);
    addBox(gantry, structure, 0.75, 0.22, 0.75, side * trackEdge, 0.11, 0);
  }
  addBox(gantry, structure, trackEdge * 2 + 0.22, 0.48, 0.49, 0, 2.55, 0);
  addBox(gantry, white, trackEdge * 2, 0.055, 0.025, 0, 2.71, -0.254);
  addBox(gantry, black, 2.62, 0.35, 0.09, 0, 2.51, -0.257);
  const lights = new THREE.Group();
  lights.name = 'Start lights';
  for (let i = -2; i <= 2; i++) {
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.112, 12, 8), lamp);
    lens.position.set(i * 0.39, 2.50, -0.31);
    lens.scale.z = 0.49;
    lights.add(lens);
  }
  gantry.add(lights);

  const course = new THREE.Group();
  course.add(grid, gantry);
  return course;
}

export function setGridSignal(track, status) {
  const lamps = track.getObjectByName('Start lights');
  const color = status === 'countdown' ? 0xff2019 : status === 'racing' ? 0x2bf089 : 0x202833;
  const material = lamps.children[0].material;
  material.color.setHex(color);
  material.emissive.setHex(color);
  // Lit lamps go past full brightness so the bloom pass gives them a halo.
  material.emissiveIntensity = status === 'countdown' || status === 'racing' ? 1.7 : 0.4;
}

function createCrowd() {
  const rows = 6;
  const seatsPerRow = 52;
  const fan = new THREE.CapsuleGeometry(0.12, 0.26, 3, 8);
  const crowd = new THREE.InstancedMesh(fan, new THREE.MeshStandardMaterial({ roughness: 0.9 }), rows * seatsPerRow);
  const shirts = [0xe4513f, 0xf3e9d8, 0x4d86c6, 0xf2bd3d, 0x5c4b78, 0x66a585].map((color) => new THREE.Color(color));
  const random = seededRandom(11);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < crowd.count; i++) {
    const row = Math.floor(i / seatsPerRow);
    const z = ((i % seatsPerRow) / (seatsPerRow - 1) - 0.5) * 18.2 + (random() - 0.5) * 0.14;
    matrix.makeTranslation(-1.2 + row * -0.46, 0.72 + row * 0.31 + random() * 0.09, z);
    // Shrinking a fan to nothing leaves an empty seat.
    if (random() < 0.14) matrix.scale(new THREE.Vector3(0, 0, 0));
    crowd.setMatrixAt(i, matrix);
    crowd.setColorAt(i, shirts[Math.floor(random() * shirts.length)]);
  }
  return crowd;
}

export function createGrandstand(circuit) {
  const stand = atTrack(circuit, gridProgress(circuit, 14), roadWidth / 2 + 6.9);
  const metal = new THREE.MeshStandardMaterial({ color: 0x536373, metalness: 0.32 });
  const foundation = new THREE.MeshStandardMaterial({ color: 0x788894 });
  const seats = [0x24364b, 0x9f302b, 0xdbd8cc].map((color) => new THREE.MeshStandardMaterial({ color }));
  for (let row = 0; row < 6; row++) {
    const y = 0.33 + row * 0.31;
    const x = -1.2 + row * -0.46;
    addBox(stand, foundation, 0.47, y, 19, x, y / 2, 0);
    for (let block = -2; block <= 2; block++) {
      addBox(stand, seats[(row + block + 3) % seats.length], 0.27, 0.15, 3.25, x, y + 0.10, block * 3.7);
    }
  }

  for (const z of [-8.7, -4.35, 0, 4.35, 8.7]) {
    addBox(stand, metal, 0.13, 3.45, 0.15, -3.7, 1.725, z);
  }
  addBox(stand, metal, 3.22, 0.13, 19.7, -2.4, 3.52, 0).rotation.z = -0.10;
  stand.add(createCrowd());
  return stand;
}

export function createHills() {
  const hills = new THREE.Group();
  const samples = 144;
  for (const [radius, color, phase] of [[78, 0x4d5f5c, 1.3], [104, 0x716a86, 3.1]]) {
    const positions = [];
    const indices = [];
    for (let i = 0; i <= samples; i++) {
      const angle = i * 2 * Math.PI / samples;
      const ridge = radius + 3 * Math.sin(angle * 9 + phase);
      const y = 6.2 + 3.1 * Math.sin(angle * 7 + phase) + 1.6 * Math.cos(angle * 15) + 0.8 * Math.sin(angle * 23);
      for (const [distance, height] of [[ridge - 12, -0.14], [ridge - 6, y * 0.36], [ridge, y], [ridge + 12, -0.6]]) {
        positions.push(distance * Math.cos(angle), height, distance * Math.sin(angle));
      }
      if (i === samples) continue;
      for (let row = 0; row < 3; row++) {
        const a = i * 4 + row;
        indices.push(a, a + 4, a + 1, a + 1, a + 4, a + 5);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    hills.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, flatShading: true })));
  }
  return hills;
}
