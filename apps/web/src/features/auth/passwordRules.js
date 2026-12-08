// Mirrors PASSWORD_RULES in apps/api/src/lib/validators.js. The API is the source of truth;
// this list only drives the live checklist on the sign-up form.
const encoder = new TextEncoder();

export const PASSWORD_RULES = [
  { id: 'length', label: 'At least 10 characters', test: (p) => p.length >= 10 },
  { id: 'lower', label: 'A lowercase letter', test: (p) => /[a-z]/.test(p) },
  { id: 'upper', label: 'An uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { id: 'number', label: 'A number', test: (p) => /\d/.test(p) },
  { id: 'symbol', label: 'A symbol, like ! or #', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

export function passwordProblems(password) {
  const problems = PASSWORD_RULES.filter((rule) => !rule.test(password));
  if (encoder.encode(password).length > 72) {
    problems.push({ id: 'max', label: 'At most 72 bytes (shorter, or fewer emoji)' });
  }
  return problems;
}
