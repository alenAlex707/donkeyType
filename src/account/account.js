function unwrap({ data, error }) {
  // Supabase returns errors instead of throwing them, which makes them easy to miss.
  if (error) throw error;
  return data;
}

export function createAccount(client) {
  async function getUser() {
    return unwrap(await client.auth.getSession()).session?.user ?? null;
  }

  async function getAccessToken() {
    // Never throws, because a player whose sign-in can't be read still races as a guest.
    try {
      return unwrap(await client.auth.getSession()).session?.access_token ?? null;
    } catch {
      return null;
    }
  }

  function onUserChange(listener) {
    let current;
    client.auth.onAuthStateChange((event, session) => {
      const user = session?.user ?? null;
      // Refreshed tokens and refocused tabs repeat this event for the same person.
      if (current !== undefined && current?.id === user?.id) return;
      current = user;
      // Supabase holds a lock during this callback, so requests made inside it would wait forever.
      setTimeout(() => listener(user));
    });
  }

  async function signIn(provider) {
    // The browser leaves for the provider's page and comes back to this address.
    unwrap(await client.auth.signInWithOAuth({
      provider, options: { redirectTo: location.origin + location.pathname },
    }));
  }

  async function signInFailed() {
    return Boolean((await client.auth.initialize()).error);
  }

  async function signOut() {
    // "local" leaves the player's other devices signed in.
    unwrap(await client.auth.signOut({ scope: 'local' }));
  }

  async function deleteAccount() {
    unwrap(await client.rpc('delete_own_account'));
    await signOut();
  }

  async function loadDriverName() {
    // The database only ever returns the player's own row, so no filter is needed.
    return unwrap(await client.from('profiles').select('driver_name').maybeSingle())?.driver_name ?? '';
  }

  async function saveDriverName(name) {
    const { id } = await getUser();
    unwrap(await client.from('profiles').upsert({ id, driver_name: name }));
  }

  return {
    getUser, getAccessToken, onUserChange, signIn, signInFailed, signOut, deleteAccount, loadDriverName, saveDriverName,
  };
}
