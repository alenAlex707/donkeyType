import * as THREE from 'three';
import { getTrackPoint } from './circuit.js';

export function sampleCircuit(circuit, count) {
  return Array.from({ length: count }, (_, i) => getTrackPoint(circuit, i / count));
}

export function distanceToCircuit(samples, x, z) {
  return Math.min(...samples.map(({ position }) => Math.hypot(position.x - x, position.z - z)));
}

// Positive offsets are to the right of the direction of travel.
export function besideTrack(circuit, samples, progress, offset, clearance) {
  const { position, tangent } = getTrackPoint(circuit, ((progress % 1) + 1) % 1);
  const x = position.x - tangent.z * offset;
  const z = position.z + tangent.x * offset;
  // Another part of the stage can pass close by, so check against the whole road.
  if (distanceToCircuit(samples, x, z) < clearance) return null;
  const place = new THREE.Object3D();
  place.position.set(x, 0, z);
  place.rotation.y = Math.atan2(tangent.x, tangent.z);
  return place;
}

export function findCorners(samples) {
  const reach = 6;
  const corners = [];
  for (let i = 0; i < samples.length; i++) {
    const from = samples[i].tangent;
    const to = samples[(i + reach) % samples.length].tangent;
    const turn = Math.atan2(from.z * to.x - from.x * to.z, from.dot(to));
    if (Math.abs(turn) < 0.45) continue;
    const previous = corners.at(-1);
    if (previous && i - previous.index < reach * 1.7) continue;
    // A left turn throws cars to the right, so that is the side to protect.
    corners.push({ index: i, progress: (i + reach / 2) / samples.length, outside: Math.sign(turn) });
  }
  return corners;
}

export function instance(geometry, material, matrices) {
  const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
  mesh.castShadow = true;
  return mesh;
}

export function paint(geometry, color) {
  // Baking color into each part lets a whole tree or lamp draw as one object.
  const part = geometry.index ? geometry.toNonIndexed() : geometry;
  const shade = new THREE.Color(color);
  const colors = new Float32Array(part.getAttribute('position').count * 3);
  for (let i = 0; i < colors.length; i += 3) shade.toArray(colors, i);
  part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  part.deleteAttribute('uv');
  return part;
}
