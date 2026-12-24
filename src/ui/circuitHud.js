export function mountCircuitHud() {
  const panel = document.createElement('aside');
  panel.className = 'circuit-hud';
  panel.innerHTML = '<canvas width="344" height="204" role="img" aria-label="Stage map and your position"></canvas>';
  document.querySelector('.dashboard').append(panel);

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
    context.lineJoin = 'round';
    // A dark edge keeps the white line visible against bright sky.
    context.lineWidth = 14;
    context.strokeStyle = 'rgba(20, 12, 6, 0.4)';
    context.stroke();
    context.lineWidth = 6;
    context.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    context.stroke();

    // Arc-length samples let the map marker use the same progress as the car.
    const index = progress * (projected.length - 1);
    const start = projected[Math.floor(index)];
    const end = projected[Math.ceil(index)];
    const fraction = index % 1;
    const x = start[0] + (end[0] - start[0]) * fraction;
    const y = start[1] + (end[1] - start[1]) * fraction;
    // Trace the finished part of the lap up to the marker.
    context.beginPath();
    context.moveTo(...projected[0]);
    for (const point of projected.slice(1, Math.floor(index) + 1)) context.lineTo(...point);
    context.lineTo(x, y);
    context.lineWidth = 9;
    context.strokeStyle = '#ffffff';
    context.stroke();
    context.beginPath();
    context.arc(x, y, 12, 0, Math.PI * 2);
    context.fillStyle = '#ff3b22';
    context.fill();
  }

  return { setCircuit, draw };
}
