import './accountMenu.css';

const views = {
  signIn: `
    <h2 id="account-title">Sign in</h2>
    <p>Your driver name follows you to any device. You can always race without an account.</p>
    <div class="race-actions">
      <button type="button" class="primary" data-action="google">Sign in with Google</button>
      <button type="button" class="primary" data-action="github">Sign in with GitHub</button>
      <button type="button" data-action="close">Back</button>
    </div>
  `,
  signedIn: `
    <h2 id="account-title">Account</h2>
    <p>Signed in as <b class="account-email"></b></p>
    <div class="race-actions">
      <button type="button" class="primary" data-action="close">Back to racing</button>
      <button type="button" data-action="signOut">Sign out</button>
      <button type="button" data-action="askDelete">Delete account</button>
    </div>
  `,
  confirmDelete: `
    <h2 id="account-title">Delete account?</h2>
    <p>This removes your account, driver name, and saved race results for good. Best times in this browser stay.</p>
    <div class="race-actions">
      <button type="button" data-action="home">Keep account</button>
      <button type="button" class="primary" data-action="delete">Delete for good</button>
    </div>
  `,
};

export function mountAccountMenu(account) {
  let user = null;

  const opener = document.createElement('button');
  opener.type = 'button';
  opener.className = 'account-button';
  opener.hidden = true;
  const dialog = document.createElement('dialog');
  dialog.className = 'account-dialog';
  dialog.setAttribute('aria-labelledby', 'account-title');
  // Clicking the empty area must keep focus in here, or typing would reach the race behind.
  dialog.tabIndex = -1;
  dialog.innerHTML = `
    <div class="account-view"></div>
    <p class="account-error" role="alert"></p>
    <p><a href="/privacy.html" target="_blank">What we keep about you</a></p>
  `;
  const view = dialog.querySelector('.account-view');
  const error = dialog.querySelector('.account-error');

  function show(name) {
    view.innerHTML = views[name];
    error.textContent = '';
    const email = view.querySelector('.account-email');
    // GitHub players can keep their email private.
    if (email) email.textContent = user.email || 'a private address';
    if (dialog.open) view.querySelector('button').focus();
  }

  const showHome = () => show(user ? 'signedIn' : 'signIn');

  function open() {
    showHome();
    dialog.showModal();
  }

  const actions = {
    close: () => dialog.close(),
    home: showHome,
    askDelete: () => show('confirmDelete'),
    google: () => account.signIn('google'),
    github: () => account.signIn('github'),
    signOut: account.signOut,
    delete: account.deleteAccount,
  };

  async function run(action) {
    dialog.inert = true;
    error.textContent = '';
    try {
      await actions[action]();
    } catch {
      error.textContent = 'That didn’t work. Check your connection and try again.';
    } finally {
      dialog.inert = false;
    }
  }

  opener.addEventListener('click', open);
  dialog.addEventListener('click', ({ target }) => {
    const action = target.closest('button')?.dataset.action;
    if (action) run(action);
  });
  dialog.addEventListener('keydown', (event) => event.stopPropagation());
  // Hand the keyboard back to the race.
  dialog.addEventListener('close', () => document.activeElement?.blur());
  document.body.append(opener, dialog);

  return {
    setUser(nextUser) {
      const changed = nextUser?.id !== user?.id;
      user = nextUser;
      opener.textContent = user ? 'Account' : 'Sign in';
      opener.hidden = false;
      // Redrawing for the same player would wipe a message they still need to read.
      if (dialog.open && changed) showHome();
    },
    showSignInFailed() {
      open();
      error.textContent = 'Sign-in didn’t finish. Please try again.';
    },
  };
}
