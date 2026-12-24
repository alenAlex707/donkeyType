import './raceHud.css';

const lightCount = 12;

export function mountRaceHud() {
  const hud = document.createElement('aside');
  hud.className = 'race-hud';
  // The readouts change constantly, which would flood a screen reader.
  hud.setAttribute('aria-hidden', 'true');
  hud.innerHTML = `
    <div class="shift-lights">${'<i></i>'.repeat(lightCount)}</div>
    <p class="speed"><strong>0</strong> km/h</p>
    <p class="nitro-label">Nitro</p>
  `;
  document.querySelector('.dashboard').append(hud);

  const speed = hud.querySelector('strong');
  const label = hud.querySelector('.nitro-label');
  const lights = [...hud.querySelectorAll('i')];
  let lit = 0;

  return function draw(kmh, charge) {
    const text = String(Math.round(kmh));
    if (speed.textContent !== text) speed.textContent = text;

    // The last light waits for a full charge, so a full row always means nitro.
    const nextLit = Math.floor(charge * lightCount);
    if (nextLit === lit) return;
    lit = nextLit;
    lights.forEach((light, index) => light.classList.toggle('lit', index < lit));
    const active = lit === lightCount;
    hud.classList.toggle('active', active);
    label.textContent = active ? 'Nitro on' : 'Nitro';
  };
}
