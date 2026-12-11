# 2026-12-11: Phase 13, Letters by email, and free deployment

Letters to future you can now also arrive by email on their day, and the whole app can run on free hosting: one Render service, Neon, Brevo and cron-job.org.

## Built

- **Delivery job** (`apps/api/src/lib/letterDelivery.js`), following the plan:
  1. Letters left in `sending` for over 15 minutes go back to `scheduled`, or to `failed` if they already had 5 tries.
  2. Up to 20 due letters with a recipient are claimed in one `UPDATE … FOR UPDATE SKIP LOCKED`.
  3. Each is emailed with `sendMail`:
     - subject "A letter from you, written on Friday, 11 December 2026", using the writer's time zone;
     - the email has a gentle opening line, the subject, the letter, and "Open it in My little world" with a link to `${APP_URL}/letters/:id`;
     - there is a text part and a simple HTML part, and the letter is escaped in the HTML.
  4. Success: `sent` and `sent_at`. Failure: `last_error` is saved, then the letter goes back to `scheduled`, or becomes `failed` after 5 tries.
  5. It returns `{ sent, retried, failed }` (plus `recovered` inside the job) and logs counts only.
- **New column `letters.sending_at`** (migration `0004_letter_delivery`). It records when a run claimed the letter, so "stuck for 15 minutes" can be measured. `sent_at` already existed.
- **`POST /api/internal/letters/deliver`** (`routes/internal.js`):
  - needs `Authorization: Bearer ${CRON_SECRET}`, compared in constant time;
  - anything else gets a 404, including a signed-in user, and so does every call when `CRON_SECRET` isn't set;
  - it isn't behind `requireAuth`.
- **Config:**
  - `CRON_SECRET` is optional in development and required in production (32+ characters);
  - `trust proxy` defaults to 1 hop in production.
- **Production serving** (`app.js`):
  - **All API routes moved under `/api`.** The static fallback alone wasn't enough: `/letters/:id` is both an API route and a page, so a refresh on a letter would have returned JSON.
  - `/health` still answers at the root too, for Render's health check.
  - In production the API serves `apps/web/dist`: files under `assets/` are cached as immutable, and `index.html` is `no-cache`. Any other page falls back to `index.html`.
  - Unknown `/api/*` paths are still a JSON 404.
- **Web client** (`lib/api.js`):
  - `VITE_API_URL` keeps its old meaning (the API's address, `http://localhost:4000`), and the client adds `/api`, so the existing `.env` needs no change;
  - a production build without it calls the same address.
- **Letter rules** (`routes/letters.js`):
  - `sending`, `sent` and `failed` letters are now unlocked: they can be read and opened, but not edited.
  - `failed` used to mean "a draft again". Now it only says the email couldn't be sent.
  - `last_error` is never returned to the client.
- **The island** (`/home` `lettersReady`) now also counts unopened letters that were emailed (or couldn't be). Before, a letter dropped off the island as soon as its email went out.
- **Time capsule:**
  - **"Email it to me"** switch in the letter editor (the Settings switch style):
    - New letters have it on, with the account's address, once the email is confirmed.
    - While the email isn't confirmed it's off, with the hint "It opens here in the tower. Confirm your email to also get it by mail."
    - Any address can be typed in "Send it to".
    - Turning it off keeps the address in the form, but saves none.
  - The default comes from `defaultRecipient()` (`features/letters/capsule.js`):
    - The "Send letters to" setting, which sign-up fills with the account's email, is used as is when it's another address.
    - When it's the account's own address, it's used only once that address is confirmed.
    - When "Send letters to" was cleared, letters aren't emailed.
  - A sealed letter says "A copy goes to … on its day."
  - Shelf cards and the letter page show "Sent to your email", "On its way to your email" (due or sending) or "Couldn't email it, but it's here" (`emailLine()`). Another recipient's address is shown by name.
- **README:**
  - a new **Deploy (free)** section: Neon, Brevo, Render build and start commands, every environment variable, cron-job.org;
  - the `/api` prefix, the internal route, how letter emails work and how to try them locally, and the build phases.
- **`.env.example`:** `CRON_SECRET` was added, and the `VITE_API_URL` note was updated.

## Fixed while checking

- **"Email it to me" was on for unconfirmed accounts.** Sign-up saves the account's own email as "Send letters to", so the first version of the default ignored confirmation. Fixed as described above.
- **Render build would have failed.** With `NODE_ENV=production`, `npm ci` skips devDependencies (Vite, drizzle-kit). The build command is `npm ci --include=dev && …`.

## Checked by hand

The dev servers on 4000 and 5173 weren't running, and weren't touched. Every check used port 4100 and throwaway `@auth-test.invalid` accounts, deleted afterwards. Before the run that covers the whole database, I checked that no real account had due letters with an email.

- **Production mode**: a build without `VITE_API_URL`, and the API with `NODE_ENV=production` on 4100.
  - `/`, `/settings` and `/letters/<id>` return `index.html`.
  - `/api/health` and `/health` return `{ ok: true }`.
  - `/api/letters` returns a JSON 401, and `/api/nope` a JSON 404.
  - Assets are cached as `immutable`, and `index.html` is `no-cache`. Helmet's CSP doesn't block the app.
  - A missing or wrong secret returns 404.
- **Headless Chromium against that server:**
  - unconfirmed account: the switch is off and shows the confirm hint;
  - after confirming: a new letter has the switch on with the account's email. Off then on brings the address back. Sealing shows "A copy goes to … on its day.";
  - a letter set to `sent` and one set to `failed`: both sit on "Ready to open" with "Sent to your email" and "Couldn't email it, but it's here". The page never contains the stored error. The failed one opens with "Break the seal";
  - phone (375 px): no sideways scroll;
  - dark mode reads clearly.
- **Development flow** (from the plan; `SMTP_HOST` empty, `CRON_SECRET` set):
  - I scheduled a letter 2 minutes ahead and moved its time into the past instead of waiting.
  - Before its time the run sends 0. A wrong secret gets a 404.
  - With the secret, it returns `{ sent: 1 }` and the email is printed in the API terminal with the right subject, text and link.
  - A second call sends nothing, and the app shows the letter as `sent`.

## Tests

- `apps/api/test/letterDelivery.test.js` (new, 8 tests). Each run is limited to test accounts, so the developer's own letters are never touched.
  - only due letters are sent, and letters without a recipient are skipped. The email's subject, text and link are checked;
  - two runs at once, then a third, send each letter once;
  - a failure retries, then stops at `failed` after 5 tries. A failed letter isn't tried again, still opens in the app, can't be edited, and doesn't show the error;
  - a retry that then works is sent;
  - letters stuck in `sending` for over 15 minutes are recovered, newer ones are left alone, and a stuck letter that ran out of tries becomes `failed`;
  - the route: a missing or wrong secret, a bare secret, or a signed-in user without the secret all get a 404. With no `CRON_SECRET` it is always a 404. The right secret returns counts only.
- `test/progress.test.js`: `lettersReady` still counts a `sent` or `failed` letter until it's opened.
- `test/helpers.js`: requests go to `/api…`, and `useTestServer(options)` passes options to `createApp`.
- `apps/web/src/features/letters/capsule.test.js`:
  - `shelfOf` for `sending` and `failed`;
  - new tests for `defaultRecipient` and `emailLine`.
- Results:
  - API: 104/104.
  - Web: 62/62, run from `apps/web`.
  - `npm run build` passes.

## Not done yet

- **Deploying.** The README steps are written, but nothing is deployed: that needs the owner's Render, Neon, Brevo and cron-job.org accounts. The free-tier limits in the plan weren't checked again today. Check them before you sign up.
- **Emails to other people's addresses.** A letter can be emailed to any address typed in, and only the account's own email is confirmed. That was already true before this phase. If it matters, a later phase could ask for confirmation, or limit emails to the account's address.
- **Root `npm test`** still fails at the web step, as in the Phase 11 notes. Run the web tests from `apps/web`.
- **A local `npm run build` still picks up `VITE_API_URL` from `.env`.** That build is meant for development. On Render there is no `.env`, so its build calls the same address.
- Phase 14: a slimmer, island-themed menu.
