import * as THREE from 'three';

const roadWidth = 6;
const segments = 256;

export const curve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-12, 0, 10),
  new THREE.Vector3(1, 0, 11),
  new THREE.Vector3(13, 0, 8),
  new THREE.Vector3(19, 0, 2),
  new THREE.Vector3(17, 0, -6),
  new THREE.Vector3(8, 0, -11),
  new THREE.Vector3(-4, 0, -9),
  new THREE.Vector3(-14, 0, -12),
  new THREE.Vector3(-21, 0, -6),
  new THREE.Vector3(-22, 0, 3),
], true);

// A denser length map keeps distance traveled per second consistent on turns.
curve.arcLengthDivisions = 1000;

export function getTrackPoint(t) {
  return { position: curve.getPointAt(t), tangent: curve.getTangentAt(t) };
}

function createRibbon(samples, inner, outer, height, color) {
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

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color }));
}

export function createTrack() {
  const track = new THREE.Group();
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 180),
    new THREE.MeshStandardMaterial({ color: 0x647b55 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;

  const samples = Array.from({ length: segments }, (_, i) => getTrackPoint(i / segments));
  const edge = roadWidth / 2;
  track.add(ground, createRibbon(samples, -edge, edge, 0, 0x353b42));

  // Raise the painted edges slightly so they don't flicker against the road.
  track.add(
    createRibbon(samples, -edge + 0.18, -edge + 0.30, 0.01, 0xf8edce),
    createRibbon(samples, edge - 0.30, edge - 0.18, 0.01, 0xf8edce),
  );

  // The start and finish share one line because the route is a closed loop.
  const finishLine = new THREE.Mesh(
    new THREE.BoxGeometry(roadWidth - 0.6, 0.01, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xf8edce }),
  );
  const { position, tangent } = samples[0];
  finishLine.position.copy(position);
  finishLine.position.y = 0.012;
  finishLine.lookAt(finishLine.position.clone().add(tangent));
  track.add(finishLine);

  return track;
}
