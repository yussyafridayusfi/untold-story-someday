// Kept in step with usernameSchema in apps/api/src/lib/validators.js.
export const USERNAME_HINT = '3 to 20 letters, numbers, dots or underscores. You can sign in with it.';

/** The first rule the username breaks, or null when it's fine. */
export function usernameProblem(value) {
  const u = value.trim().toLowerCase();
  if (u.length < 3) return 'Username must be at least 3 characters';
  if (u.length > 20) return 'Username must be at most 20 characters';
  if (!/^[a-z0-9._]+$/.test(u)) return 'Use only letters, numbers, dots and underscores';
  if (!/^[a-z0-9]/.test(u)) return 'Start with a letter or number';
  return null;
}
