import assert from 'node:assert/strict';
import test from 'node:test';
import { generateCircuit, getTrackPoint, hasTrackClearance, lapLength } from './circuit.js';
import { setGridSignal } from './circuitDetails.js';
import { createTrack, disposeMeshes } from './track.js';

test('the same race seed recreates the same track, and different seeds change its shape', () => {
  const layout = (seed) => generateCircuit(seed).getSpacedPoints(96).map((point) => point.toArray());
  assert.deepEqual(layout(73), layout(73));
  assert.equal(new Set(Array.from({ length: 20 }, (_, seed) => JSON.stringify(layout(seed)))).size, 20);
});

test('each layout has real straights and changes of direction that an oval cannot pass', () => {
  for (const seed of [0, 1, 2]) {
    const circuit = generateCircuit(seed);
    const points = circuit.getSpacedPoints(128).slice(0, -1);
    let left = 0;
    let right = 0;
    for (let i = 0; i < points.length; i++) {
      const next = points[(i + 1) % points.length];
      const approach = next.clone().sub(points[i]);
      const departure = points[(i + 2) % points.length].clone().sub(next);
      const turn = Math.atan2(approach.clone().cross(departure).y, approach.dot(departure));
      if (turn < 0) left -= turn;
      else right += turn;
    }
    assert(left > 1 && right > 1, `seed ${seed} must include bends in both directions`);
    assert(circuit.curves[0].getLength() + circuit.curves.at(-1).getLength() > 20);
  }
});

// Node has no canvas, and this test only needs textures to exist, not their pixels.
globalThis.document ??= {
  createElement: () => ({
    getContext: () => ({
      fillRect() {}, fillText() {}, putImageData() {},
      createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4) }),
      createRadialGradient: () => ({ addColorStop() {} }),
    }),
  }),
};

test('a generated circuit can be built, lit, and released', () => {
  const track = createTrack(generateCircuit(42));
  const lamps = track.getObjectByName('Start lights');
  assert.equal(lamps.children.length, 5);
  setGridSignal(track, 'countdown');
  assert.equal(lamps.children[0].material.emissive.getHex(), 0xff2019);
  let disposals = 0;
  lamps.children[0].material.addEventListener('dispose', () => { disposals++; });
  disposeMeshes(track);
  assert.equal(disposals, 1);
});

test('generated loops leave space for curbs and lanes and keep lap distance consistent', () => {
  for (const seed of [...Array.from({ length: 80 }, (_, i) => i * 9017), 0xffffffff]) {
    const circuit = generateCircuit(seed);
    assert(hasTrackClearance(circuit), `insufficient clearance for seed ${seed}`);
    assert(Math.abs(circuit.getLength() - lapLength) < 0.001);
    const start = getTrackPoint(circuit, 0);
    const finish = getTrackPoint(circuit, 1);
    assert(start.position.distanceTo(finish.position) < 0.001);
    assert(start.tangent.dot(finish.tangent) > 0.999);
    const sector = circuit.getSpacedPoints(4);
    assert(sector[1].distanceTo(sector[2]) > 10);
  }
});
