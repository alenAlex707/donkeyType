export function mountCircuitHud() {
  const panel = document.createElement('aside');
  panel.className = 'circuit-hud';
  panel.innerHTML = '<h2>Circuit</h2><canvas width="344" height="204" role="img" aria-label="Circuit and your position"></canvas>';
  document.body.append(panel);

  const canvas = panel.querySelector('canvas');
  const context = canvas.getContext('2d');
  let projected = [];
  let lastProgress;

  function setCircuit(points) {
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    const xmin = Math.min(...xs);
    const xmax = Math.max(...xs);
    const ymin = Math.min(...ys);
    const ymax = Math.max(...ys);
    const scale = Math.min((canvas.width - 34) / (xmax - xmin), (canvas.height - 30) / (ymax - ymin));
    projected = points.map(([x, y]) => [
      canvas.width / 2 + (x - (xmin + xmax) / 2) * scale,
      canvas.height / 2 + (y - (ymin + ymax) / 2) * scale,
    ]);
    lastProgress = undefined;
  }

  function draw(progress) {
    if (!projected.length || progress === lastProgress) return;
    lastProgress = progress;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.beginPath();
    context.moveTo(...projected[0]);
    for (const point of projected.slice(1)) context.lineTo(...point);
    context.closePath();
    context.lineWidth = 9;
    context.strokeStyle = '#303b4b';
    context.stroke();
    context.lineWidth = 3;
    context.strokeStyle = '#d0dbe4';
    context.stroke();

    // Arc-length samples let the map marker use the same progress as the car.
    const index = progress * (projected.length - 1);
    const start = projected[Math.floor(index)];
    const end = projected[Math.ceil(index)];
    const fraction = index % 1;
    const x = start[0] + (end[0] - start[0]) * fraction;
    const y = start[1] + (end[1] - start[1]) * fraction;
    context.beginPath();
    context.arc(x, y, 8, 0, Math.PI * 2);
    context.fillStyle = '#ff5f55';
    context.fill();
  }

  return { setCircuit, draw };
}
