import * as THREE from 'three';
import { getTrackPoint, roadWidth } from './circuit.js';
import { instance } from './placement.js';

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
  // Keep the start arch on the straight when a layout turns early.
  return Math.min(distance, circuit.curves[0].getLength() * 0.78) / circuit.getLength();
}

export function createStageTape(samples, offset) {
  const postEvery = 8;
  const colors = [0xf4efe6, 0xd8322a].map((color) => new THREE.Color(color));
  const positions = [];
  const shades = [];
  const posts = [];

  samples.forEach(({ position, tangent }, i) => {
    const next = samples[(i + 1) % samples.length];
    const color = colors[Math.floor(i / 2) % 2];

    function corner(sample, step, y) {
      // Tape sags between its posts, which reads as cloth instead of a rail.
      const sag = 0.1 * Math.sin(Math.PI * ((i % postEvery) + step) / postEvery);
      positions.push(sample.position.x - sample.tangent.z * offset, y - sag, sample.position.z + sample.tangent.x * offset);
      shades.push(color.r, color.g, color.b);
    }
    const here = { position, tangent };
    corner(here, 0, 0.72);
    corner(here, 0, 0.84);
    corner(next, 1, 0.72);
    corner(here, 0, 0.84);
    corner(next, 1, 0.84);
    corner(next, 1, 0.72);

    if (i % postEvery === 0) {
      posts.push(new THREE.Matrix4().makeTranslation(
        position.x - tangent.z * offset, 0.46, position.z + tangent.x * offset));
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  geometry.computeVertexNormals();
  const tape = new THREE.Group();
  tape.add(
    new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.6, side: THREE.DoubleSide,
    })),
    instance(new THREE.CylinderGeometry(0.045, 0.055, 0.92, 6),
      new THREE.MeshStandardMaterial({ color: 0x7a5a3f, roughness: 0.95 }), posts),
  );
  return tape;
}

function createBanner(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  context.fillStyle = '#e4261f';
  context.fillRect(0, 0, 1024, 128);
  context.fillStyle = '#fff4e2';
  context.font = 'italic 900 96px system-ui, sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('DONKEYTYPE RALLY', 512, 70, 900);
  // Checks at both ends mark the finish as well as the start.
  for (let i = 0; i < 16; i++) {
    context.fillStyle = (i + Math.floor(i / 4)) % 2 ? '#17151c' : '#fff';
    context.fillRect(Math.floor(i / 4) * 16, (i % 4) * 32, 16, 32);
    context.fillRect(1008 - Math.floor(i / 4) * 16, (i % 4) * 32, 16, 32);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ map, roughness: 0.6 }));
}

export function createStartArch(circuit) {
  const line = atTrack(circuit, 0);
  addBox(line, new THREE.MeshStandardMaterial({ color: 0xf7f2e6 }), roadWidth * 0.96, 0.012, 0.3, 0, 0.018, 0);

  const arch = atTrack(circuit, gridProgress(circuit, 15));
  const fabric = new THREE.MeshStandardMaterial({ color: 0xe4261f, roughness: 0.55 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1e1c26 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0x303741, emissive: 0x111923 });
  const trackEdge = roadWidth / 2 + 0.75;
  // Fat tubes with rounded ends look like the inflatable arches used at rally starts.
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 2.7, 6, 18), fabric);
    leg.position.set(side * trackEdge, 1.6, 0);
    leg.castShadow = true;
    arch.add(leg);
  }
  const beam = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, trackEdge * 2, 6, 18), fabric);
  beam.rotation.z = Math.PI / 2;
  beam.position.y = 3.2;
  beam.castShadow = true;
  const banner = createBanner(trackEdge * 1.75, 0.74);
  // Cars approach from behind the arch, so the text has to face backwards.
  banner.rotation.y = Math.PI;
  banner.position.set(0, 3.2, -0.44);
  arch.add(beam, banner);

  addBox(arch, dark, 2.5, 0.36, 0.12, 0, 2.58, -0.3);
  const lights = new THREE.Group();
  lights.name = 'Start lights';
  for (let i = -2; i <= 2; i++) {
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), lamp);
    lens.position.set(i * 0.42, 2.58, -0.37);
    lens.scale.z = 0.49;
    lights.add(lens);
  }
  arch.add(lights);

  const start = new THREE.Group();
  start.add(line, arch);
  return start;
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
