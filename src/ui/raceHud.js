import './raceHud.css';

export function mountRaceHud() {
  const hud = document.createElement('aside');
  hud.className = 'race-hud';
  // The readouts change constantly, which would flood a screen reader.
  hud.setAttribute('aria-hidden', 'true');
  hud.innerHTML = `
    <p class="speed"><strong>0</strong> km/h</p>
    <p class="nitro-label"><span>Nitro</span><i></i></p>
  `;
  document.querySelector('.dashboard').append(hud);

  const speed = hud.querySelector('strong');
  const label = hud.querySelector('.nitro-label span');
  let drawnCharge = 0;

  return function draw(kmh, charge) {
    const text = String(Math.round(kmh));
    if (speed.textContent !== text) speed.textContent = text;

    if (charge === drawnCharge) return;
    drawnCharge = charge;
    hud.style.setProperty('--charge', charge);
    const active = charge === 1;
    hud.classList.toggle('active', active);
    label.textContent = active ? 'Nitro on' : 'Nitro';
  };
}
