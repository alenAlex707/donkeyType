import * as THREE from 'three';

export const roadWidth = 8.8;
export const lapLength = 232;
const qualitySamples = 256;

// Original layouts with a fast chicane, alternating Esses, or a hairpin-led straight.
const layouts = [
  [[57, 28], [72, 13], [66, -7], [78, -27], [65, -43], [31, -45], [3, -37],
    [-17, -18], [-35, -22], [-56, -37], [-76, -18], [-75, 9], [-58, 28]],
  [[58, 29], [76, 10], [66, -14], [42, -17], [30, 1], [6, -2],
    [-9, -23], [-37, -30], [-65, -20], [-75, 3], [-63, 22], [-52, 29]],
  [[30, 76], [49, 54], [55, 16], [47, -17], [25, -32], [-27, -32],
    [-51, -21], [-48, 3], [-23, 6], [13, 5], [13, 37], [-32, 37], [-48, 52], [-40, 76]],
];

export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 2 ** 32;
  };
}

function roundCorner(previous, point, next) {
  const approach = point.clone().sub(previous);
  const departure = next.clone().sub(point);
  const turn = approach.angleTo(departure);
  const halfTurn = Math.tan(turn / 2);
  if (halfTurn < 1e-6) return Array.from({ length: 4 }, () => point.clone());
  const setback = Math.min(approach.length() * 0.46, departure.length() * 0.46, 22 * halfTurn);
  approach.normalize();
  departure.normalize();

  // A rounded corner shares the incoming and outgoing straight's tangent.
  const entry = point.clone().addScaledVector(approach, -setback);
  const exit = point.clone().addScaledVector(departure, setback);
  const arm = (4 / 3) * (setback / halfTurn) * Math.tan(turn / 4);
  return [entry, entry.clone().addScaledVector(approach, arm), exit.clone().addScaledVector(departure, -arm), exit];
}

function buildPath(corners, scale) {
  const path = new THREE.CurvePath();
  const grid = corners.at(-1)[3].clone().lerp(corners[0][0], 0.5).multiplyScalar(scale);
  let last = grid;
  for (const corner of corners) {
    const [entry, a, b, exit] = corner.map((point) => point.clone().multiplyScalar(scale));
    path.add(new THREE.LineCurve3(last, entry));
    if (!entry.equals(exit)) path.add(new THREE.CubicBezierCurve3(entry, a, b, exit));
    last = exit;
  }
  path.add(new THREE.LineCurve3(last, grid));
  return path;
}

function makeCurve(layout, random, variation) {
  const stretch = 1 + (random() - 0.5) * 0.24 * variation;
  const points = layout.map(([x, z], i) => new THREE.Vector3(
    x * stretch + (random() - 0.5) * 8 * variation,
    0,
    z + (i === 0 || i === layout.length - 1 ? 0 : (random() - 0.5) * 9 * variation),
  ));
  const corners = points.map((point, i) => roundCorner(points.at(i - 1), point, points[(i + 1) % points.length]));
  return buildPath(corners, lapLength / buildPath(corners, 1).getLength());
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
  const layout = layouts[Math.floor(random() * layouts.length)];
  // Retry with smaller changes to preserve the chosen corner sequence.
  for (const variation of [1, 0.75, 0.5, 0.3, 0.15, 0.05]) {
    const candidate = makeCurve(layout, random, variation);
    if (hasTrackClearance(candidate)) return candidate;
  }
  return makeCurve(layout, random, 0);
}

export function getTrackPoint(circuit, progress) {
  // CurvePath already samples by distance along its straight and curved segments.
  return { position: circuit.getPoint(progress), tangent: circuit.getTangent(progress) };
}
