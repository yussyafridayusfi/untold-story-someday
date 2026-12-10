# 2026-12-08: Phase 5, Settings, password and export

## Built

- **Session version** (migration `0001_session_version`): `users.session_version`, carried in the session token as `sv`. `requireAuth` now reads it from the database on every request and refuses a token whose version doesn't match. That is one primary-key lookup per request, and it also refuses tokens for deleted accounts.
- **`POST /auth/password`:**
  - Needs the current password. A wrong one is a 400 on that field.
  - The new password follows the sign-up rules and must differ from the current one.
  - It bumps the session version in the same transaction, then gives this browser a fresh cookie, so every other browser is signed out on its next request.
  - Rate limit: 10 failed attempts per 15 minutes.
- **`GET/PATCH /settings`:** display name, time zone, default letter recipient (empty clears it) and theme. Unknown fields are rejected, and the email can't be changed here.
- **`GET /export`:** one JSON file (`format: 1`) with your account, settings, moods, entries (with mood name and tags) and letters, sealed ones included in full. No password hash, session version or delivery bookkeeping. Sent as an attachment with `Cache-Control: no-store`.
- **Settings page** (`/settings`, replacing the "Coming soon" placeholder):
  - **You and your time:** name, a time zone list with "Use this device's zone", the current time in the chosen zone, and the letter recipient. Saving updates the sidebar straight away and refreshes the calendar and letters when the zone changes.
  - **Appearance:** the theme applies as you pick it and goes back if saving fails.
  - **Password:** current, new (with the same live checklist as sign-up) and confirm. A message says other browsers were signed out.
  - **Your data:** "Download my data" saves the file and says how many entries and letters it holds.
- The password checklist moved to `components/PasswordChecklist.jsx`, shared by sign-up and Settings.
- **Tests:** `apps/api/test/account.test.js`, 12 tests. They cover settings validation and isolation, password rules, the other-browser sign-out, and export contents and isolation. 61 of 61 pass.

## Fixed along the way

- Rare test failure: `updated_at` on entries was set from Node's clock (milliseconds) while `created_at` came from Postgres (microseconds). An edit in the same millisecond as the create could record an `updatedAt` earlier than the original. Both now use the database's `now()`. Six full runs passed afterwards.

## Decided

- Sealed letters are in the export in full. It is the owner's own copy, and the seal is a feature of the app, not an access rule. The page says so.
- Changing the password is also the way to sign out other browsers. A separate "sign out everywhere" button would be easy to add later on top of the same version column.
- Sessions issued before this phase carry no version, so everyone signs in once more after upgrading.

## Test data

- The browser test account's password was reset directly in the database and then changed through the Settings page. The current one is in the session scratchpad, not in the repo.
