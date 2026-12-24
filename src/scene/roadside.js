import * as THREE from 'three';
import { lapLength, roadWidth, seededRandom } from './circuit.js';
import { besideTrack, findCorners, instance } from './placement.js';

const edge = roadWidth / 2;
const shirts = [0xe4513f, 0xf3e9d8, 0x4d86c6, 0xf2bd3d, 0x5c4b78, 0x66a585].map((color) => new THREE.Color(color));
const skins = [0xf0c8a4, 0xc98f66, 0x8a5a3c, 0xe2b084].map((color) => new THREE.Color(color));

function createBales(circuit, samples, corners) {
  const matrices = [];
  for (const { progress, outside } of corners) {
    for (let i = -4; i <= 4; i++) {
      const place = besideTrack(circuit, samples, progress + i * 1.3 / lapLength, outside * (edge + 0.85), edge + 0.7);
      if (!place) continue;
      place.position.y = 0.3;
      place.updateMatrix();
      matrices.push(place.matrix);
    }
  }
  const bales = instance(new THREE.BoxGeometry(0.62, 0.62, 1.16),
    new THREE.MeshStandardMaterial({ color: 0xd9ac55, roughness: 1 }), matrices);
  bales.receiveShadow = true;
  return bales;
}

function createCornerSigns(circuit, samples, corners) {
  const signs = new THREE.Group();
  // The arrows are plain text, so one drawing helper covers both directions.
  const [left, right] = ['<<<', '>>>'].map((arrows) => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffd22e';
    context.fillRect(0, 0, 256, 96);
    context.fillStyle = '#17151c';
    context.font = '900 108px system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(arrows, 128, 50, 240);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map, roughness: 0.7 });
  });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6d4f38, roughness: 0.95 });

  for (const { progress, outside } of corners) {
    const place = besideTrack(circuit, samples, progress + 3 / lapLength, outside * (edge + 2.3), edge + 2.1);
    if (!place) continue;
    // Face back towards the cars that are still approaching the bend.
    place.rotation.y += Math.PI - outside * 0.75;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.86), outside > 0 ? left : right);
    face.position.set(0, 1.15, 0.05);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.92, 0.07), wood);
    back.position.y = 1.15;
    back.castShadow = true;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 0.1), wood);
    post.position.y = 0.4;
    place.add(face, back, post);
    signs.add(place);
  }
  return signs;
}

function createSpectators(circuit, samples, corners) {
  const random = seededRandom(11);
  const people = [];
  // Fans gather at the start and on the outside of the best corners.
  const spots = [{ progress: 0.03, side: 1 }, { progress: 0.045, side: -1 },
    ...corners.map(({ progress, outside }) => ({ progress, side: outside }))];
  for (const { progress, side } of spots) {
    for (let i = 0; i < 26; i++) {
      const along = (random() - 0.5) * 13 / lapLength;
      const away = edge + 2.9 + random() * 2.6;
      const place = besideTrack(circuit, samples, progress + along, side * away, edge + 2.5);
      if (!place) continue;
      place.rotation.y = random() * Math.PI * 2;
      place.scale.setScalar(0.85 + random() * 0.3);
      place.updateMatrix();
      people.push(place.matrix);
    }
  }
  const bodies = instance(new THREE.CapsuleGeometry(0.17, 0.62, 3, 8).translate(0, 0.48, 0),
    new THREE.MeshStandardMaterial({ roughness: 0.9 }), people);
  const heads = instance(new THREE.SphereGeometry(0.13, 8, 6).translate(0, 1.08, 0),
    new THREE.MeshStandardMaterial({ roughness: 0.8 }), people);
  // The bodies already cast a full silhouette, so skip the heads in the shadow pass.
  heads.castShadow = false;
  people.forEach((_, i) => {
    bodies.setColorAt(i, shirts[Math.floor(random() * shirts.length)]);
    heads.setColorAt(i, skins[Math.floor(random() * skins.length)]);
  });
  return [bodies, heads];
}

function createRocks(circuit, samples) {
  const random = seededRandom(23);
  const matrices = [];
  for (let i = 0; i < 90; i++) {
    const side = random() < 0.5 ? -1 : 1;
    const place = besideTrack(circuit, samples, random(), side * (edge + 1.9 + random() * 2.5), edge + 1.75);
    if (!place) continue;
    place.rotation.set(random() * 3, random() * 3, random() * 3);
    place.scale.set(0.2 + random() * 0.45, 0.16 + random() * 0.3, 0.2 + random() * 0.45);
    place.updateMatrix();
    matrices.push(place.matrix);
  }
  return instance(new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: 0x8b8177, flatShading: true, roughness: 0.95 }), matrices);
}

export function createRoadside(circuit, samples) {
  const corners = findCorners(samples);
  const roadside = new THREE.Group();
  roadside.add(
    createBales(circuit, samples, corners),
    createCornerSigns(circuit, samples, corners),
    ...createSpectators(circuit, samples, corners),
    createRocks(circuit, samples),
  );
  return roadside;
}
