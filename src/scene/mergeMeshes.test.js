import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { mergeMeshes } from './mergeMeshes.js';

test('parts sharing a material become one mesh in the same place', () => {
  const [paint, glass] = [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()];
  const group = new THREE.Group();
  const nested = new THREE.Group();
  for (const [material, x] of [[paint, -3], [paint, 5], [glass, 0]]) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
    mesh.position.x = x;
    group.add(mesh);
  }
  group.add(nested);
  const before = new THREE.Box3().setFromObject(group);
  mergeMeshes(group);

  const meshes = group.children.filter((child) => child.isMesh);
  assert.deepEqual(meshes.map(({ material }) => material), [paint, glass]);
  assert(group.children.includes(nested));
  assert(new THREE.Box3().setFromObject(group).equals(before));
});
