import assert from 'node:assert/strict';
import test from 'node:test';
import { createAccount } from './account.js';
import { syncDriverName } from './syncDriverName.js';

function fakeAccount({ user = { id: 'ada' }, saved = '' } = {}) {
  const writes = [];
  return {
    writes,
    getUser: async () => user,
    loadDriverName: async () => saved,
    saveDriverName: async (name) => writes.push(name),
  };
}

function useLocalName(t, name) {
  const values = new Map([['donkeytype:name', name]]);
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  t.after(() => { delete globalThis.localStorage; });
  return () => values.get('donkeytype:name');
}

test('a new device takes the name saved in the account', async (t) => {
  const localName = useLocalName(t, 'Guest');
  const account = fakeAccount({ saved: 'Ada' });
  assert.equal(await syncDriverName(account, { chosenHere: false }), 'Ada');
  assert.equal(localName(), 'Ada');
  assert.deepEqual(account.writes, []);
});

test('a first sign-in saves the name already used on this device', async (t) => {
  useLocalName(t, 'Ada');
  const account = fakeAccount();
  assert.equal(await syncDriverName(account, { chosenHere: false }), 'Ada');
  assert.deepEqual(account.writes, ['Ada']);
});

test('a name chosen for a room replaces the saved one', async (t) => {
  const localName = useLocalName(t, 'Grace');
  const account = fakeAccount({ saved: 'Ada' });
  assert.equal(await syncDriverName(account, { chosenHere: true }), 'Grace');
  assert.equal(localName(), 'Grace');
  assert.deepEqual(account.writes, ['Grace']);
});

test('guests are never saved', async (t) => {
  useLocalName(t, 'Ada');
  const account = fakeAccount({ user: null });
  assert.equal(await syncDriverName(account, { chosenHere: true }), '');
  assert.deepEqual(account.writes, []);
});

test('listeners hear about a change of player, not every refreshed token', async () => {
  let emit;
  const account = createAccount({ auth: { onAuthStateChange: (listener) => { emit = listener; } } });
  const heard = [];
  account.onUserChange((user) => heard.push(user?.id ?? null));
  for (const id of [null, 'ada', 'ada', null]) emit('EVENT', id && { user: { id } });
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.deepEqual(heard, [null, 'ada', null]);
});

test('a failed delete is reported and leaves the player signed in', async () => {
  let signedOut = false;
  const account = createAccount({
    rpc: async () => ({ data: null, error: new Error('offline') }),
    auth: { signOut: async () => { signedOut = true; return { error: null }; } },
  });
  await assert.rejects(account.deleteAccount(), /offline/);
  assert.equal(signedOut, false);
});

test('a sign-in that cannot be read counts as a guest', async () => {
  const tokenFor = (getSession) => createAccount({ auth: { getSession } }).getAccessToken();
  assert.equal(await tokenFor(async () => ({ data: { session: { access_token: 'pass' } }, error: null })), 'pass');
  assert.equal(await tokenFor(async () => ({ data: { session: null }, error: null })), null);
  assert.equal(await tokenFor(async () => ({ data: {}, error: new Error('offline') })), null);
});
