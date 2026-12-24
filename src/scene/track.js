import * as THREE from 'three';
import { getTrackPoint, lapLength, roadWidth, seededRandom } from './circuit.js';
import { createStageTape, createStartArch } from './circuitDetails.js';
import { createScenery } from './scenery.js';

const segments = 512;
const textureTile = 4;

function createGrain() {
  // Fine speckle gives flat surfaces something to slide past the camera, which sells speed.
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  const image = context.createImageData(size, size);
  const random = seededRandom(3);
  for (let i = 0; i < image.data.length; i += 4) {
    const shade = 176 + random() * 79;
    image.data.set([shade, shade, shade, 255], i);
  }
  context.putImageData(image, 0, 0);
  const grain = new THREE.CanvasTexture(canvas);
  grain.colorSpace = THREE.SRGBColorSpace;
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.anisotropy = 8;
  return grain;
}

function createGravel() {
  const texture = createGrain();
  const context = texture.image.getContext('2d');
  const random = seededRandom(5);
  // Loose stones of different sizes keep the road from looking like smooth tarmac.
  for (let i = 0; i < 1500; i++) {
    const shade = Math.round(120 + random() * 135);
    context.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
    const size = 1 + random() * 3.5;
    context.fillRect(random() * 256, random() * 256, size, size);
  }
  return texture;
}

// Whole waves around the lap keep a wandering edge continuous at the start line.
function wander(base, amount, phase) {
  return (index) => {
    const angle = index / segments * Math.PI * 2;
    return base + amount * (0.6 * Math.sin(angle * 23 + phase) + 0.4 * Math.sin(angle * 61 + phase * 2));
  };
}

function createRibbon(samples, inner, outer, height, palette, { map = null, roughness = 0.88 } = {}) {
  const positions = [];
  const uvs = [];
  const normals = [];
  const colors = [];
  const shades = palette.map((color) => new THREE.Color(color));

  function push(index, offsetAt, color) {
    const offset = offsetAt(index);
    // The perpendicular to the tangent keeps both edges a fixed distance away.
    const { position, tangent } = samples[index % segments];
    positions.push(position.x - tangent.z * offset, height, position.z + tangent.x * offset);
    // A whole number of repeats around the lap hides the seam.
    uvs.push(offset / textureTile, index / segments * Math.round(lapLength / textureTile));
    normals.push(0, 1, 0);
    colors.push(color.r, color.g, color.b);
  }

  for (let i = 0; i < segments; i++) {
    const color = shades[Math.floor(i / 4) % shades.length];
    for (const [step, offsetAt] of [[0, inner], [0, outer], [1, inner], [0, outer], [1, outer], [1, inner]]) {
      push(i + step, offsetAt, color);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const ribbon = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness, map }));
  ribbon.receiveShadow = true;
  return ribbon;
}

function createGround(grain) {
  const geometry = new THREE.PlaneGeometry(260, 260, 78, 78);
  const positions = geometry.getAttribute('position');
  const colors = new Float32Array(positions.count * 3);
  const base = new THREE.Color(0x6f8545);
  const shade = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    const band = Math.sin(positions.getY(i) * 0.58 + positions.getX(i) * 0.27);
    shade.copy(base).multiplyScalar(1 + band * 0.085 + (i * 17 % 11 - 5) * 0.006).toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 52, uv.getY(i) * 52);
  const ground = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, map: grain }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
  ground.receiveShadow = true;
  return ground;
}

export function createTrack(circuit) {
  const track = new THREE.Group();
  const samples = Array.from({ length: segments }, (_, i) => getTrackPoint(circuit, i / segments));
  const edge = roadWidth / 2;
  const grain = createGrain();
  const gravel = createGravel();
  const dirt = { map: gravel, roughness: 1 };
  track.add(
    createGround(grain),
    createRibbon(samples, wander(-edge - 1.1, 0.45, 1), wander(edge + 1.1, 0.45, 4), -0.024, [0x857a4c], dirt),
    createRibbon(samples, wander(-edge, 0.22, 2), wander(edge, 0.22, 5), 0, [0xb08a60, 0xad875d], dirt),
  );
  // Passing cars press two darker, smoother ruts into the loose surface.
  for (const center of [-2.5, -0.8, 0.8, 2.5]) {
    track.add(createRibbon(samples, wander(center - 0.32, 0.12, center), wander(center + 0.32, 0.12, center + 1),
      0.006, [0x8f6c48, 0x8c6945], dirt));
  }
  track.add(
    createStageTape(samples, -edge - 1.5), createStageTape(samples, edge + 1.5),
    createStartArch(circuit), createScenery(circuit),
  );
  return track;
}

export function disposeMeshes(group) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  group.traverse((object) => {
    if (!object.isMesh) return;
    geometries.add(object.geometry);
    materials.add(object.material);
    if (object.material.map) textures.add(object.material.map);
    if (object.isInstancedMesh) object.dispose();
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  for (const texture of textures) texture.dispose();
}
