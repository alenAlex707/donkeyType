import './raceHud.css';

const fullScaleKmh = 320;
const arcs = { outer: 'M36.4 163.6A90 90 0 1 1 163.6 163.6', inner: 'M46.3 153.7A76 76 0 1 1 153.7 153.7' };

export function mountRaceHud() {
  const hud = document.createElement('aside');
  hud.className = 'race-hud';
  // The gauges change constantly, which would flood a screen reader.
  hud.setAttribute('aria-hidden', 'true');
  // A path length of 1 lets the dash offset be the unfilled fraction of each arc.
  hud.innerHTML = `
    <svg viewBox="0 0 200 200">
      <path class="gauge-track" d="${arcs.outer}" stroke-width="7"/>
      <path class="gauge-speed" d="${arcs.outer}" stroke-width="7" pathLength="1" stroke-dasharray="1 1"/>
      <path class="gauge-track" d="${arcs.inner}" stroke-width="12"/>
      <path class="gauge-nitro" d="${arcs.inner}" stroke-width="12" pathLength="1" stroke-dasharray="1 1"/>
    </svg>
    <p class="speed"><strong>0</strong>km/h</p>
    <p class="nitro-label">Nitro</p>
  `;
  document.body.append(hud);

  const speed = hud.querySelector('strong');
  const label = hud.querySelector('.nitro-label');
  const speedArc = hud.querySelector('.gauge-speed');
  const nitroArc = hud.querySelector('.gauge-nitro');

  function fill(arc, fraction) {
    const offset = (1 - Math.min(1, fraction)).toFixed(3);
    if (arc.getAttribute('stroke-dashoffset') !== offset) arc.setAttribute('stroke-dashoffset', offset);
  }

  return function draw(kmh, charge) {
    const text = String(Math.round(kmh));
    if (speed.textContent !== text) speed.textContent = text;
    fill(speedArc, kmh / fullScaleKmh);
    fill(nitroArc, charge);
    const active = charge === 1;
    if (hud.classList.contains('active') === active) return;
    hud.classList.toggle('active', active);
    label.textContent = active ? 'Nitro on' : 'Nitro';
  };
}
