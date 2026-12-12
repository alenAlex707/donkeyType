import './screens.css';

export function leaveRoom() {
  const url = new URL(location.href);
  url.searchParams.delete('room');
  url.searchParams.delete('name');
  location.assign(url);
}

export function mountRoomEntry() {
  const form = document.createElement('form');
  form.className = 'room-entry';
  form.setAttribute('aria-label', 'Multiplayer');
  form.innerHTML = `
    <div class="shortcuts"><kbd>Enter</kbd> Restart <kbd>Esc</kbd> New passage</div>
    <input aria-label="Name" placeholder="Name" name="name" autocomplete="nickname">
    <input aria-label="Room code" placeholder="Room code" name="room" required>
    <div class="race-actions">
      <button type="submit">Join room</button>
      <button type="button" class="primary">Create room</button>
    </div>
  `;

  const name = form.elements.namedItem('name');
  const room = form.elements.namedItem('room');

  function enterRoom(code) {
    const url = new URL(location.href);
    url.searchParams.set('room', code);
    if (name.value.trim()) url.searchParams.set('name', name.value.trim());
    else url.searchParams.delete('name');
    location.assign(url);
  }

  room.addEventListener('input', () => room.setCustomValidity(''));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (room.value.trim()) enterRoom(room.value.trim());
    else {
      room.setCustomValidity('Enter a room code.');
      room.reportValidity();
    }
  });

  form.querySelector('[type="button"]').addEventListener('click', () => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const random = crypto.getRandomValues(new Uint8Array(5));
    enterRoom(Array.from(random, (byte) => alphabet[byte % alphabet.length]).join(''));
  });
  document.body.append(form);
}
