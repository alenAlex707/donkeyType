import * as THREE from 'three';

export function attachNameTag(car, label) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  const font = 'bold 40px sans-serif';
  const padding = 18;
  context.font = font;
  canvas.width = Math.ceil(Math.min(context.measureText(label).width, 476)) + padding * 2;
  canvas.height = 66;

  context.fillStyle = 'rgba(17, 24, 32, 0.92)';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.font = font;
  context.textBaseline = 'middle';
  context.textAlign = 'center';
  context.fillStyle = '#f4f6f8';
  context.fillText(label, canvas.width / 2, canvas.height / 2, canvas.width - padding * 2);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map, depthWrite: false, toneMapped: false });
  const tag = new THREE.Sprite(material);
  tag.name = label;
  tag.position.y = 1.4;
  const height = 0.34;
  // Keep the label's aspect ratio even though multiplayer cars are narrowed.
  tag.scale.set(height * canvas.width / canvas.height / car.scale.x, height, 1);
  car.add(tag);
  return tag;
}

export function disposeNameTag(tag) {
  tag.removeFromParent();
  tag.material.map.dispose();
  tag.material.dispose();
}
