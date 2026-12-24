import * as THREE from 'three';

const capacity = 700;

const vertexShader = /* glsl */ `
  attribute vec4 tint;
  attribute float size;
  uniform float viewportHeight;
  varying vec4 shade;
  void main() {
    shade = tint;
    vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewPosition;
    // Convert a size in world units to pixels at this distance.
    gl_PointSize = size * projectionMatrix[1][1] * viewportHeight * 0.5 / -viewPosition.z;
  }
`;

const fragmentShader = /* glsl */ `
  varying vec4 shade;
  void main() {
    float edge = 1.0 - smoothstep(0.0, 0.5, length(gl_PointCoord - 0.5));
    gl_FragColor = vec4(shade.rgb, shade.a * edge);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// One fixed pool serves every effect. Reusing the oldest slot avoids creating
// objects mid-race, which would cause garbage collection stutters.
export function createParticles() {
  const positions = new Float32Array(capacity * 3);
  const tints = new Float32Array(capacity * 4);
  const sizes = new Float32Array(capacity);
  const pool = Array.from({ length: capacity }, () => ({ life: 0 }));
  let cursor = 0;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('tint', new THREE.BufferAttribute(tints, 4));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader, transparent: true, depthWrite: false, uniforms: { viewportHeight: { value: 1 } },
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  // Dust hangs above the ruts and light pools on the road, so draw it after them.
  points.renderOrder = 2;
  const drawSize = new THREE.Vector2();
  points.onBeforeRender = (renderer) => {
    material.uniforms.viewportHeight.value = renderer.getDrawingBufferSize(drawSize).y;
  };

  function emit(position, velocity, { color, size, life, alpha = 1, growth = 0, gravity = 0, drag = 0 }) {
    const particle = pool[cursor];
    Object.assign(particle, { life, duration: life, size, alpha, growth, gravity, drag, velocity: velocity.clone() });
    position.toArray(positions, cursor * 3);
    color.toArray(tints, cursor * 4);
    cursor = (cursor + 1) % capacity;
  }

  function update(delta) {
    for (let i = 0; i < capacity; i++) {
      const particle = pool[i];
      if (particle.life <= 0) continue;
      particle.life = Math.max(0, particle.life - delta);
      const remaining = particle.life / particle.duration;
      particle.velocity.multiplyScalar(Math.exp(-particle.drag * delta));
      particle.velocity.y -= particle.gravity * delta;
      positions[i * 3] += particle.velocity.x * delta;
      positions[i * 3 + 2] += particle.velocity.z * delta;
      tints[i * 4 + 3] = particle.alpha * remaining;
      const size = particle.size + particle.growth * (1 - remaining);
      sizes[i] = particle.life === 0 ? 0 : size;
      // Lift a cloud as it grows, or the ground slices off its lower half.
      positions[i * 3 + 1] = Math.max(size * 0.32, positions[i * 3 + 1] + particle.velocity.y * delta);
    }
    for (const name of ['position', 'tint', 'size']) geometry.getAttribute(name).needsUpdate = true;
  }

  function clear() {
    for (const particle of pool) particle.life = 0;
    sizes.fill(0);
  }

  return { points, emit, update, clear };
}
