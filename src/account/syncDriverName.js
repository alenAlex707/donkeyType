import { loadName, saveName } from '../storage/driverName.js';

// Joining a room means the name was just chosen here, so it wins. Otherwise the
// account's name wins, which is how it reaches a new device.
export async function syncDriverName(account, { chosenHere }) {
  if (!await account.getUser()) return '';
  const local = loadName();
  const saved = await account.loadDriverName();
  const name = chosenHere ? local || saved : saved || local;
  if (!name) return '';
  if (name !== saved) await account.saveDriverName(name);
  if (name !== local) saveName(name);
  return name;
}
