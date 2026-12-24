import * as THREE from 'three';

export function attachNameTag(car, label) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  const font = 'bold 40px sans-serif';
  const padding = 18;
  context.font = font;
  canvas.width = Math.ceil(Math.min(context.measureText(label).width, 476)) + padding * 2;
  canvas.height = 66;

  context.font = font;
  context.textBaseline = 'middle';
  context.textAlign = 'center';
  // An outline keeps the name readable over sky, dust or trees without a box behind it.
  context.lineJoin = 'round';
  context.lineWidth = 9;
  context.strokeStyle = 'rgba(20, 12, 6, 0.8)';
  context.strokeText(label, canvas.width / 2, canvas.height / 2, canvas.width - padding * 2);
  context.fillStyle = '#ffffff';
  context.fillText(label, canvas.width / 2, canvas.height / 2, canvas.width - padding * 2);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map, depthWrite: false, toneMapped: false });
  const tag = new THREE.Sprite(material);
  tag.name = label;
  tag.position.y = 1.85;
  const height = 0.34;
  tag.scale.set(height * canvas.width / canvas.height, height, 1);
  car.add(tag);
  return tag;
}

export function disposeNameTag(tag) {
  tag.removeFromParent();
  tag.material.map.dispose();
  tag.material.dispose();
}
