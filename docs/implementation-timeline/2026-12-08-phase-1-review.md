# 2026-12-08: Phase 1 review against superior-skills

Phase 1 (database + auth) was reviewed against the superior-skills rules for API security, logic, database, testing and UI.

## Changed

- **Error logging** (`apps/api/src/middleware/error-handler.js`): unexpected errors are still logged, but a Drizzle query error is reduced to its SQL, the driver's code and the stack frames. Before this, the logged message included the bound parameters. On signup those include the email and the password hash.
- **Absolute session limit** (`apps/api/src/lib/session.js`, `SESSION_MAX_HOURS`, default 12): the token carries `auth_time` from sign-in, and every refresh keeps it. The 5-minute idle timeout is unchanged. Before this, a session kept active never expired.
- **Automated tests** (`apps/api/test/auth.test.js`, `npm test`): cover registration rules, the 12 default moods, duplicate email, cookie flags, `/auth/me`, the absolute limit, refresh keeping `auth_time`, logout, generic login errors, the 429 with `Retry-After`, and the log redaction. 10 of 10 pass against the local database.

## Decided, not changed

- `POST /auth/register` returns 409 for an email that already exists, which tells a caller the address has an account. This was kept for clearer sign-up errors. The register limiter (10 per hour per IP) bounds probing.
- Logout clears the cookie but cannot revoke a copy of the token, which stays valid for at most the idle window (5 minutes). Phase 5 (change password) should add a per-user token version so a password change ends other sessions.
- "Coming soon" pages stay: they are labeled as unavailable, which matches the rule to make controls work or label them unavailable.

## Effect on existing sessions

Tokens issued before this change have no `auth_time` and are refused, so anyone signed in had to sign in again once.
