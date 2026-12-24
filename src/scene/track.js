import * as THREE from 'three';
import { getTrackPoint, lapLength, roadWidth, seededRandom } from './circuit.js';
import { createBarriers, createGrandstand, createStartingGrid } from './circuitDetails.js';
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

function createRibbon(samples, inner, outer, height, palette, { map = null, roughness = 0.88 } = {}) {
  const positions = [];
  const uvs = [];
  const normals = [];
  const colors = [];
  // Painting whole faces keeps the red and white curb blocks crisp at their boundaries.
  const shades = palette.map((color) => new THREE.Color(color));

  function push(index, offset, color) {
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
    for (const [step, offset] of [[0, inner], [0, outer], [1, inner], [0, outer], [1, outer], [1, inner]]) {
      push(i + step, offset, color);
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
  const base = new THREE.Color(0x7c8a4c);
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
  track.add(createGround(grain),
    createRibbon(samples, -edge - 1.45, edge + 1.45, -0.024, [0x8b8a80], { map: grain }),
    createRibbon(samples, -edge, edge, 0, [0x4a4b55], { map: grain, roughness: 0.72 }));

  const grandstand = createGrandstand(circuit);
  const curb = [0xf0e8d8, 0xd33630];
  track.add(
    createRibbon(samples, -edge - 0.59, -edge, 0.025, curb),
    createRibbon(samples, edge, edge + 0.59, 0.025, curb),
    createRibbon(samples, -edge + 0.12, -edge + 0.21, 0.01, [0xf5efdf]),
    createRibbon(samples, edge - 0.21, edge - 0.12, 0.01, [0xf5efdf]),
    createBarriers(samples, -edge - 1.45), createBarriers(samples, edge + 1.45),
    createStartingGrid(circuit), grandstand, createScenery(circuit, grandstand),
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
