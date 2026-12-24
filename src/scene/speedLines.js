import * as THREE from 'three';

const lineCount = 90;
const depth = 34;

export function createSpeedLines(camera) {
  const positions = new Float32Array(lineCount * 6);
  const streaks = Array.from({ length: lineCount }, () => {
    const angle = Math.random() * Math.PI * 2;
    const radius = 3.2 + Math.random() * 4.5;
    // Leaving the middle empty keeps the car and the road ahead easy to see.
    return { x: Math.cos(angle) * radius * 1.5, y: Math.sin(angle) * radius, z: -Math.random() * depth };
  });
  const colors = new Float32Array(lineCount * 6);
  for (let i = 0; i < lineCount; i++) colors.set([0.5, 1.1, 2, 0, 0, 0], i * 6);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, fog: false,
  }));
  lines.frustumCulled = false;
  // Being a child of the camera keeps the streaks around the edge of the view.
  camera.add(lines);

  return function update(delta, strength) {
    lines.visible = strength > 0.01;
    if (!lines.visible) return;
    lines.material.opacity = strength * 0.5;
    streaks.forEach((streak, i) => {
      streak.z = (streak.z + delta * 60) % depth;
      if (streak.z > 0) streak.z -= depth;
      const { x, y, z } = streak;
      positions.set([x, y, z, x, y, z - 1 - strength * 2.5], i * 6);
    });
    geometry.getAttribute('position').needsUpdate = true;
  };
}
