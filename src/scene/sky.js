import * as THREE from 'three';

const vertexShader = /* glsl */ `
  varying vec3 direction;
  void main() {
    direction = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 zenith;
  uniform vec3 middle;
  uniform vec3 horizon;
  uniform vec3 cloud;
  uniform vec3 disc;
  uniform float discPower;
  uniform float stars;
  uniform vec3 lightDirection;
  varying vec3 direction;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 cell = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(cell), hash(cell + vec2(1, 0)), f.x),
      mix(hash(cell + vec2(0, 1)), hash(cell + vec2(1, 1)), f.x), f.y);
  }

  void main() {
    vec3 ray = normalize(direction);
    float height = max(ray.y, 0.0);
    vec3 color = mix(horizon, middle, smoothstep(0.0, 0.26, height));
    color = mix(color, zenith, smoothstep(0.2, 0.75, height));

    // Projecting the ray onto a flat ceiling makes clouds bunch up near the horizon.
    vec2 ceiling = ray.xz / (height + 0.16) * vec2(1.1, 2.3);
    float density = noise(ceiling) * 0.55 + noise(ceiling * 2.3) * 0.28 + noise(ceiling * 5.1) * 0.17;
    float sunward = max(dot(ray, lightDirection), 0.0);
    vec3 cloudColor = mix(cloud * 0.68, cloud, 0.35 + 0.65 * sunward);
    color = mix(color, cloudColor, smoothstep(0.5, 0.78, density) * smoothstep(0.02, 0.2, height) * 0.7);

    // One star at most sits in each cell of a fine grid, hidden wherever there is cloud.
    vec2 grid = ray.xz / (height + 0.35) * 90.0;
    float sparkle = step(0.985, hash(floor(grid))) * (1.0 - smoothstep(0.05, 0.4, length(fract(grid) - 0.5)));
    color += stars * sparkle * smoothstep(0.05, 0.3, height) * (1.0 - smoothstep(0.4, 0.6, density)) * 1.6;

    // Values above 1 are what the bloom pass turns into glow.
    color += disc * pow(sunward, 24.0) * discPower * 0.07;
    color += disc * discPower * smoothstep(0.9986, 0.9993, sunward);
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createSky() {
  const uniforms = {
    discPower: { value: 1 }, stars: { value: 0 }, lightDirection: { value: new THREE.Vector3(0, 1, 0) },
  };
  for (const name of ['zenith', 'middle', 'horizon', 'cloud', 'disc']) uniforms[name] = { value: new THREE.Color() };
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader, uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), material);
  // Drawing the sky last skips its clouds wherever something already covers them.
  sky.renderOrder = 1;
  return sky;
}

export function paintSky(sky, daylight) {
  const { uniforms } = sky.material;
  for (const name of ['zenith', 'middle', 'horizon', 'cloud', 'disc']) uniforms[name].value.copy(daylight[name]);
  uniforms.discPower.value = daylight.discPower;
  uniforms.stars.value = daylight.stars;
  uniforms.lightDirection.value.copy(daylight.direction);
}

export function createSkyReflections(renderer, daylight) {
  // Baking the sky into an environment map gives glossy paint something to reflect.
  const source = new THREE.Scene();
  const sky = createSky();
  paintSky(sky, daylight);
  source.add(sky);
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(source, 0, 0.1, 500);
  generator.dispose();
  sky.geometry.dispose();
  sky.material.dispose();
  return target;
}
