import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Every mesh is a separate instruction to the GPU, twice over with shadows. Parts that
// never move relative to each other can share one mesh per material and look the same.
export function mergeMeshes(group) {
  const byMaterial = new Map();
  for (const mesh of group.children.filter((child) => child.isMesh)) {
    mesh.updateMatrix();
    const source = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    source.applyMatrix4(mesh.matrix);
    if (!byMaterial.has(mesh.material)) byMaterial.set(mesh.material, []);
    byMaterial.get(mesh.material).push(source);
    mesh.geometry.dispose();
    group.remove(mesh);
  }
  for (const [material, geometries] of byMaterial) {
    group.add(new THREE.Mesh(mergeGeometries(geometries), material));
    for (const geometry of geometries) geometry.dispose();
  }
}
