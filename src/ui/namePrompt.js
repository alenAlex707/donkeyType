import './screens.css';

export function askForName(onName) {
  const overlay = document.createElement('div');
  overlay.className = 'race-overlay';
  overlay.innerHTML = `
    <form class="room-panel name-panel" aria-labelledby="name-title">
      <h2 id="name-title">Who’s driving?</h2>
      <p>Other drivers see this name above your car.</p>
      <input aria-label="Your name" placeholder="Your name" name="name" autocomplete="nickname" maxlength="20" required>
      <div class="race-actions"><button class="primary">Continue</button></div>
    </form>
  `;
  const form = overlay.firstElementChild;
  const field = form.elements.namedItem('name');
  field.addEventListener('input', () => field.setCustomValidity(''));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = field.value.trim();
    if (!name) {
      field.setCustomValidity('Enter a name.');
      field.reportValidity();
      return;
    }
    overlay.remove();
    onName(name);
  });
  document.body.append(overlay);
  field.focus();
}
