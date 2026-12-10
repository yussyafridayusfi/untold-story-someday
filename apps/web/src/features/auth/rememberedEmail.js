// The last email that signed in on this browser, so the sign-in page can fill it in after a
// sign-out. Only the email: the password is never stored anywhere on the client.
const KEY = 'untold:last-email';

export function rememberedEmail() {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return ''; // storage blocked (private mode): just start empty
  }
}

export function rememberEmail(email) {
  try {
    if (email) localStorage.setItem(KEY, email);
  } catch {
    /* ignore */
  }
}

export function forgetEmail() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
