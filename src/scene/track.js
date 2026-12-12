import * as THREE from 'three';
import { getTrackPoint, roadWidth } from './circuit.js';
import { createBarriers, createGrandstand, createStartingGrid } from './circuitDetails.js';

const segments = 512;

function createRibbon(samples, inner, outer, height, palette) {
  const vertices = [];
  const indices = [];

  for (let i = 0; i < segments; i++) {
    const { position, tangent } = samples[i];

    // The perpendicular to the tangent keeps both edges a fixed distance away.
    vertices.push(
      position.x - tangent.z * inner, height, position.z + tangent.x * inner,
      position.x - tangent.z * outer, height, position.z + tangent.x * outer,
    );

    // Share the first pair of vertices at the seam so the ribbon closes exactly.
    const current = i * 2;
    const next = ((i + 1) % segments) * 2;
    indices.push(current, current + 1, next, current + 1, next + 1, next);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  indexed.setIndex(indices);
  const geometry = indexed.toNonIndexed();
  indexed.dispose();
  geometry.computeVertexNormals();

  // Painting faces keeps the red and white curb blocks crisp at their boundaries.
  const shades = palette.map((color) => new THREE.Color(color));
  const colors = new Float32Array(segments * 18);
  for (let i = 0; i < segments; i++) {
    const color = shades[Math.floor(i / 4) % shades.length];
    for (let vertex = 0; vertex < 6; vertex++) color.toArray(colors, i * 18 + vertex * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.91 }));
}

function createGround() {
  const geometry = new THREE.PlaneGeometry(218, 218, 66, 66);
  const positions = geometry.getAttribute('position');
  const colors = new Float32Array(positions.count * 3);
  const base = new THREE.Color(0x57704d);
  const grain = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    const band = Math.sin(positions.getY(i) * 0.58 + positions.getX(i) * 0.27);
    grain.copy(base).multiplyScalar(1 + band * 0.085 + (i * 17 % 11 - 5) * 0.006).toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const ground = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
  return ground;
}

export function createTrack(circuit) {
  const track = new THREE.Group();
  const samples = Array.from({ length: segments }, (_, i) => getTrackPoint(circuit, i / segments));
  const edge = roadWidth / 2;
  track.add(createGround(), createRibbon(samples, -edge - 1.25, edge + 1.25, -0.024, [0x71817f]),
    createRibbon(samples, -edge, edge, 0, [0x303640, 0x303641, 0x313740, 0x303640]));

  const curb = [0xf0e8d8, 0xd33630];
  track.add(
    createRibbon(samples, -edge - 0.59, -edge, 0.025, curb),
    createRibbon(samples, edge, edge + 0.59, 0.025, curb),
    createRibbon(samples, -edge + 0.12, -edge + 0.21, 0.01, [0xf5efdf]),
    createRibbon(samples, edge - 0.21, edge - 0.12, 0.01, [0xf5efdf]),
    createBarriers(circuit), createStartingGrid(circuit), createGrandstand(circuit),
  );
  return track;
}

export function disposeMeshes(group) {
  const geometries = new Set();
  const materials = new Set();
  group.traverse((object) => {
    if (!object.isMesh) return;
    geometries.add(object.geometry);
    materials.add(object.material);
    if (object.isInstancedMesh) object.dispose();
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
}
