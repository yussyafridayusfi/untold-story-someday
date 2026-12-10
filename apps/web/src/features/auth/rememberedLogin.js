// The username that last signed in on this browser, so the sign-in page can fill it in after a
// sign-out. Only that: the password is never stored anywhere on the client.
const KEY = 'untold:last-login';

export function rememberedLogin() {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return ''; // storage blocked (private mode): just start empty
  }
}

export function rememberLogin(value) {
  try {
    if (value) localStorage.setItem(KEY, value);
  } catch {
    /* ignore */
  }
}

export function forgetLogin() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
