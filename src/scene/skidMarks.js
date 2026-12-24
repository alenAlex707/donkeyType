import * as THREE from 'three';

const capacity = 360;
const halfWidth = 0.13;
const spacing = 0.22;

// Slides carve ruts in the gravel, drawn as flat strips in one fixed buffer. The oldest strip is reused first.
export function createSkidMarks(wheelCount) {
  const positions = new Float32Array(capacity * 18);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    color: 0x2e2014, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide,
  }));
  mesh.frustumCulled = false;
  const trails = Array.from({ length: wheelCount }, () => null);
  const across = new THREE.Vector3();
  let cursor = 0;

  function mark(wheel, point, drifting) {
    const last = trails[wheel];
    if (!drifting) {
      trails[wheel] = null;
      return;
    }
    if (!last) {
      trails[wheel] = { point: point.clone(), edges: null };
      return;
    }
    if (last.point.distanceTo(point) < spacing) return;

    across.set(-(point.z - last.point.z), 0, point.x - last.point.x).setLength(halfWidth);
    const height = 0.013;
    const left = [point.x + across.x, height, point.z + across.z];
    const right = [point.x - across.x, height, point.z - across.z];
    // Starting from the previous strip's edges joins them without gaps in a bend.
    const [oldLeft, oldRight] = last.edges ?? [
      [last.point.x + across.x, height, last.point.z + across.z],
      [last.point.x - across.x, height, last.point.z - across.z],
    ];
    positions.set([...oldLeft, ...oldRight, ...left, ...oldRight, ...right, ...left], cursor * 18);
    cursor = (cursor + 1) % capacity;
    geometry.getAttribute('position').needsUpdate = true;
    trails[wheel] = { point: point.clone(), edges: [left, right] };
  }

  function clear() {
    positions.fill(0);
    geometry.getAttribute('position').needsUpdate = true;
    trails.fill(null);
  }

  return { mesh, mark, clear };
}
