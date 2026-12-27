import { loadName, saveName } from '../storage/driverName.js';
import './screens.css';

export const newRoom = 'new';

export function showRoomInUrl(code) {
  // Replacing the address lets a refresh rejoin this room instead of creating another.
  const url = new URL(location.href);
  url.searchParams.set('room', code);
  history.replaceState(null, '', url);
}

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
    <div class="shortcuts"><kbd>Enter</kbd> New race <kbd>Esc</kbd> Retry</div>
    <input aria-label="Name" placeholder="Name" name="name" autocomplete="nickname" maxlength="20">
    <input aria-label="Room code" placeholder="Room code" name="room" required>
    <div class="race-actions">
      <button type="submit">Join room</button>
      <button type="button" class="primary">Create room</button>
    </div>
  `;

  const name = form.elements.namedItem('name');
  const room = form.elements.namedItem('room');
  name.defaultValue = loadName();

  function enterRoom(code) {
    saveName(name.value.trim());
    const url = new URL(location.href);
    url.searchParams.set('room', code);
    if (name.value.trim()) url.searchParams.set('name', name.value.trim());
    else url.searchParams.delete('name');
    location.assign(url);
  }

  room.addEventListener('input', () => room.setCustomValidity(''));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (room.value.trim()) enterRoom(room.value.trim().toUpperCase());
    else {
      room.setCustomValidity('Enter a room code.');
      room.reportValidity();
    }
  });

  form.querySelector('[type="button"]').addEventListener('click', () => {
    // The server picks the code, so nobody can open or guess a room from here.
    enterRoom(newRoom);
  });
  document.body.append(form);

  function showName(savedName) {
    // The saved name arrives late, so leave alone anything the player has typed meanwhile.
    if (name.value === name.defaultValue) name.value = savedName;
  }

  return { showName };
}
