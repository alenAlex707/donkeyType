import * as THREE from 'three';

export const roadWidth = 8.8;
export const lapLength = 146;
const qualitySamples = 192;

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 2 ** 32;
  };
}

function makeCurve(random, variation) {
  const width = 24 + random() * 9;
  const depth = 17 + random() * 6;
  const sweep = random() * Math.PI * 2;
  const kink = random() * Math.PI * 2;
  const count = 12;
  const points = Array.from({ length: count }, (_, index) => {
    // Preserve a straight approach to the grid while varying the rest of the lap.
    const onGrid = index < 2;
    const turn = Math.PI * (0.5 + (1 - 2 * index) / count);
    const angle = turn + (onGrid ? 0 : (random() - 0.5) * 0.13 * variation);
    const waveAngle = onGrid ? Math.PI / 2 : angle;
    // Broad lobes create sweepers and infield bends without jagged consecutive corners.
    const bulge = 0.21 * Math.cos(waveAngle * 2 + sweep) + 0.105 * Math.cos(waveAngle * 3 + kink);
    const jitter = onGrid ? 0 : (random() - 0.5) * 0.12;
    const radius = 1 + (bulge + jitter) * variation;
    return new THREE.Vector3(Math.cos(angle) * width * radius, 0, Math.sin(angle) * depth * radius);
  });

  const circuit = new THREE.CatmullRomCurve3(points, true);
  circuit.arcLengthDivisions = 1200;
  // Equal lap lengths keep scene speed comparable at the same typing rate.
  const scale = lapLength / circuit.getLength();
  for (const point of points) point.multiplyScalar(scale);
  circuit.updateArcLengths();
  return circuit;
}

export function hasTrackClearance(circuit) {
  const points = circuit.getSpacedPoints(qualitySamples).slice(0, -1);
  const directions = points.map((point, i) => (
    points[(i + 1) % points.length].clone().sub(point).normalize()
  ));
  const spacing = lapLength / points.length;
  for (let i = 0; i < points.length; i++) {
    // Check curvature before placing curbs and barriers on the inside edge.
    const bend = directions[i].angleTo(directions[(i + 1) % points.length]);
    if (bend > spacing / (roadWidth / 2 + 2)) return false;
    for (let j = i + 1; j < points.length; j++) {
      const separation = Math.min(j - i, points.length - (j - i));
      if (separation * spacing >= 17 && points[i].distanceTo(points[j]) < roadWidth + 3.5) return false;
    }
  }
  return true;
}

export function generateCircuit(seed) {
  const random = seededRandom(seed);
  // Reduce variation on retries so even a run of rejected shapes yields a usable loop.
  for (const variation of [1, 0.85, 0.75, 0.65, 0.5, 0.35]) {
    const candidate = makeCurve(random, variation);
    if (hasTrackClearance(candidate)) return candidate;
  }
  const gentle = makeCurve(random, 0.13);
  return hasTrackClearance(gentle) ? gentle : makeCurve(random, 0);
}

export function getTrackPoint(circuit, progress) {
  return { position: circuit.getPointAt(progress), tangent: circuit.getTangentAt(progress) };
}
