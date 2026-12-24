import { keyFromEdit } from './keyboardEdit.js';

// Backspace in an empty field reports nothing on phones, so keep something to delete.
const padding = ' '.repeat(12);

// Phones only open their keyboard for a focused text field, so hide one in the panel.
export function createKeyCapture(onKey) {
  const field = document.createElement('input');
  field.className = 'key-capture';
  field.setAttribute('aria-label', 'Type the passage');
  Object.assign(field, { type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: false, enterKeyHint: 'go' });
  field.setAttribute('autocorrect', 'off');
  let previous = padding;

  function reset() {
    field.value = previous = padding;
  }

  field.addEventListener('input', (event) => {
    const key = keyFromEdit(previous, field.value);
    previous = field.value;
    // Changing the field while a word is being composed confuses some keyboards.
    if (!event.isComposing && previous.length < padding.length) reset();
    if (key) onKey(key);
  });

  reset();
  return { field, reset };
}
