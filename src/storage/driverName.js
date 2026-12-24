const key = 'donkeytype:name';

export function loadName() {
  try {
    return localStorage.getItem(key)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function saveName(name) {
  try {
    localStorage.setItem(key, name);
  } catch {
    // Private browsing can block storage. The name still works for this visit.
  }
}
