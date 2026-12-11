# Plan: "My Little World"

"untold story, someday" is becoming a cozy, gentle journaling game for mental health:
- a walkable pixel island, with a companion the person chooses;
- each of the person's days is a chapter of their story;
- small celebrations, with no streaks and no pressure.

The work is split into phases. **After each phase, stop so the owner can check it before the next one starts.**

## Status

| Phase | What | Status |
|---|---|---|
| 1–5 | DB and auth, moods and journal, calendar, letters, settings | done |
| 6 | Story foundation: check-ins, quests, achievements, `/home`, companion settings, export format 2 | done |
| 7 | The island: walkable map, companion dialogue, HUD, celebrations | done |
| — | Extras: "In my own words" check-ins, a WASD fix, remember the last username, usernames, email confirmation | done |
| 8 | The study: Memory collection scrapbook, and an editor that starts from the companion | done |
| 9 | The garden: Memory garden calendar | done |
| 10 | The paint shed: My emotions | done |
| 11 | The tower: Time capsule (letters) | done |
| 12 | Settings: appearance, companion, support, your collection | done |
| 13 | Letters by email, and free deployment | done |
| 14 | A slimmer, island-themed menu | done |
| 15 | Calls you may need: treasure chests with voice messages | done |

Notes for each finished phase are in `docs/implementation-timeline/`.

---

## Phase 9: The garden (Memory garden: `CalendarPage.jsx`, `calendar.css`, `apps/api/src/routes/calendar.js`)
- **API:**
  - Add each day's check-ins to the calendar response, including the latest mood.
  - Add tests, including user isolation and time-zone day boundaries.
- **Days on the grid:**
  - A day with entries grows a flower in its dominant mood's colour, sized by the number of entries (capped).
  - A day with only a check-in shows a seed.
  - An empty day is plain soil. Never style empty days as missed.
- **Keep:** the roving-tabindex grid with arrow-key navigation, the URL params, and the markers for letters due.
- **Day panel:** a garden-plot card with that day's entries and check-ins, and "Plant a memory for this day" (opens `/journal/new?date=`).
- **Summary:** "Your garden bloomed on 9 days this month."
- Reuse `dominantMood` from `features/calendar/useCalendar.js`.

## Phase 10: The paint shed (My emotions: `MoodsPage.jsx`, `apps/api/src/routes/moods.js`)
- **API:** add `last30Count` and `lastUsedAt` to each mood, counting entries and check-ins together. Add tests.
- **Cards:**
  - the emoji on a tinted circle;
  - a usage bar and "Felt 9 times this month";
  - reorder with ↑/↓ buttons and native drag.
- **Add/edit side sheet:**
  - a curated emoji grid;
  - soft colour swatches plus a custom colour;
  - a live preview chip.

## Phase 11: The tower (Time capsule: `LettersPage.jsx`, `LetterEditorPage.jsx`, `letters.css`, `routes/letters.js`)
- **API:**
  - Scheduling no longer needs a recipient.
  - A letter past its date is unlocked and returns its body.
  - `POST /letters/:id/open` sets `opened_at`. Check what Phase 6 already added before changing anything.
  - Email delivery comes in Phase 13.
- **Shelves:**
  - Sealed: a wax seal and "opens in 11 months".
  - Ready to open: a glowing envelope. The companion mentions it on the island.
  - Opened.
  - Drafts, in a small tray.
- **Editor:**
  - the existing presets (`features/letters/presets.js`) plus writing-prompt chips;
  - autosave on the journal editor's pattern, including the deferred leaving-flush fix from Phase 8.
- **Opening a letter:**
  - the seal breaks and the paper unfolds (instant under reduced motion);
  - then "Written on … · six months ago · you were feeling anxious that week", from the person's own entries around that date.

## Phase 12: Settings (`SettingsPage.jsx`)
- **Appearance:** theme plus an accent picker (sage, lavender, peach, sky, rose).
- **Companion:** change its kind and name, and toggles for chatter, quests and celebrations.
- **Support:** an optional personal support contact, shown in `SupportSheet`.
- **Account and password:** as they are now, plus username and email confirmation (already built).
- **Data export:** format 2.
- **Your collection:** every achievement as a badge with the decoration it gave the island. Unearned ones are soft outlines with a hint, with no locks or percentages.

## Phase 13: Letters by email, and free deployment

### Where it all runs (free)
Free tiers change, so check each limit before deploying.

| Piece | Service (free tier) | Why |
|---|---|---|
| API and web app | **Render**, one free web service; Express also serves `apps/web/dist` | One address for both, so the session cookie keeps working without cross-site cookie trouble. It sleeps after about 15 idle minutes, and the first visit after that takes about 30–60 s. |
| Database | **Neon** free Postgres (0.5 GB) | Doesn't expire. Render's free Postgres is deleted after 30 days. |
| Email | **Brevo** free SMTP (about 300 emails a day) | Works with the existing `SMTP_*` settings and `lib/mailer.js`, with no code change. A Gmail app password is the backup. |
| Scheduler | **cron-job.org** (free) calls the API every 15 minutes | Free web services can't run background timers while asleep. The call also wakes the server. |
| Audio | **Google Drive** share links (Phase 15) | No file storage needed. |

### Deploy steps (write them in the README "Deploy" section)
- **Web:** `npm run build` in `apps/web`.
- **Production serving:** the API serves `apps/web/dist` and falls back to `index.html` for app routes. API routes move under `/api`, or the static fallback runs after them. Pick one and update `lib/api.js`'s base URL to match.
- **Render:**
  - build command `npm ci && npm run build -w apps/web`;
  - start command `npm run db:migrate -w apps/api && npm start -w apps/api`.
- **Environment:** `NODE_ENV=production`, `DATABASE_URL` (Neon, with `sslmode=require`), `JWT_SECRET`, `APP_URL=https://<name>.onrender.com`, `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASS`, `MAIL_FROM` (an address verified with Brevo) and `CRON_SECRET`.
- **Cookies:** stay `Secure` and `SameSite=Lax` (same origin). Set `trust proxy` in Express, because Render sits behind a proxy.

### Letter email flow
- **Scheduling:**
  - "Email it to me" is on by default when the account's email is confirmed, and the letter's recipient becomes that email.
  - With an unconfirmed email, the letter just opens in the app, with the hint "Confirm your email to also get it by mail".
  - A different recipient stays possible (the existing `recipient_email`).
- **New `POST /internal/letters/deliver`:**
  - Requires `Authorization: Bearer ${CRON_SECRET}`; anything else gets a 404. It isn't behind `requireAuth`.
  - Called by cron-job.org every 15 minutes.
- **Delivery job (`apps/api/src/lib/letterDelivery.js`):**
  1. **Recover stuck letters:** `sending` rows older than 15 minutes go back to `scheduled`.
  2. **Claim** up to 20 due letters in one statement, so two runs never send the same one:
     `UPDATE letters SET status='sending', attempts=attempts+1 WHERE id IN (SELECT id FROM letters WHERE status='scheduled' AND deliver_at <= now() AND recipient_email IS NOT NULL ORDER BY deliver_at LIMIT 20 FOR UPDATE SKIP LOCKED) RETURNING *`
     The existing `letters_status_deliver_at_idx` index covers it.
  3. **Send each** with `sendMail` from `lib/mailer.js`:
     - subject: "A letter from you, written on {date}";
     - body: a gentle line, the letter text, and an "Open it in My little world" link to `${APP_URL}/letters/:id`.
  4. **On success:** status `sent` and `sent_at` (add the column if it's missing).
  5. **On failure:** save `last_error`. Below 5 attempts it goes back to `scheduled`; after that it becomes `failed`.
  6. **Returns** `{ sent, retried, failed }`, and logs only counts, never letter text.
- **In the app:** the letter still unlocks on its date even if the email fails. The Time capsule shows "Sent to your email", or "Couldn't email it, but it's here", but never the error itself.
- **Tests (`test/letterDelivery.test.js`, with the mail `outbox`):**
  - only due letters are sent;
  - running twice sends nothing twice;
  - a failure retries, then stops at `failed`;
  - stuck `sending` letters are recovered;
  - the wrong or a missing secret gets a 404;
  - letters without a recipient are skipped.
- **Check:**
  - in development: schedule a letter 2 minutes ahead, call `/internal/letters/deliver` with the secret, and see the email printed in the API terminal;
  - after deploying: schedule one 20 minutes ahead and wait for cron-job.org.

## Phase 14: A slimmer, island-themed menu
- **The sidebar** (`components/AppLayout.jsx` `NAV`) keeps three items:
  - 🏡 My little world
  - ☎️ Calls you may need (Phase 15; add it then)
  - ⚙️ Settings

  Memory collection, Memory garden, My emotions and Time capsule leave the menu, but their routes stay. They're reached through the island's buildings and the place buttons under the map.
- **Every page reached from the island** shows a small "← Back to my little world" link at the top of its header. Add it once, in `AppLayout`, for every route except `/`.
- **Style:**
  - the sidebar becomes a wooden signpost or parchment panel in the island's palette (warm wood border and cream paper, as in the dialogue box);
  - the pixel font for labels, with readable body text;
  - the active item gets a small pixel arrow;
  - the phone drawer gets the same look.
  - Works in light and dark themes and passes contrast checks.
- **Check:** nothing else links to a removed item only through the sidebar. Run `grep` for `to="/calendar"` and the other routes.

## Phase 15: "Calls you may need"
A page of treasure chests. Each holds a short voice message, as if a kind stranger were calling.

### Two kinds of calls, one flow
1. **Ready-made calls** (recorded by the owner):
   - Listed in `apps/web/src/features/calls/calls.js` as `{ key, title, caller, topic, src }`. Examples:
     - "When you can't sleep", from "A stranger who stays up late";
     - "When you feel like a burden".
   - ~~`src` is either a file in `apps/web/public/audio/calls/` or a Google Drive link.~~ Changed while building: the owner gives one shared Drive folder (`CALLS_DRIVE_FOLDER`), and each answered chest plays a random recording from it. The folder must open for anyone with the link and hold at least one recording (`npm run calls:check -w apps/api`).
   - **Recording tips:** mp3, mono, 64–96 kbps, 1–4 minutes, calm room, about −16 LUFS.
2. **Your own calls:**
   - The person adds a title, a caller name ("Mum", "Future me") and a Google Drive share link.
   - These appear as more chests and open the same way.

### Data (API)
- **New `user_calls` table:** id, user_id, title (up to 60 characters), caller_name (up to 30), drive_file_id, created_at. At most 10 per person.
- **New `call_openings` table:** user_id, call_key (a ready-made key or `user:<id>`), opened_at. Unique on (user_id, call_key).
- **Routes (`routes/calls.js`, behind `requireAuth`):**
  - `GET /calls` returns your calls and the keys you've opened;
  - `POST /calls` and `DELETE /calls/:id`;
  - `POST /calls/open` with `{ key }`;
  - `POST /calls/reset` clears every opening.
  - Another user's call returns 404.
- **Drive links:**
  - Accept `drive.google.com/file/d/<id>/…`, `open?id=<id>` and `uc?id=<id>`; save only the id; reject anything else with "Paste a Google Drive share link".
  - Remind the person to share the file as "Anyone with the link".

### The flow (web, new `pages/CallsPage.jsx` and `styles/calls.css`, at `/calls`)
1. **The treasure field:** a grid of pixel chests.
   - A closed chest shows the call's topic; an opened chest stays open, shows its caller, and can be replayed.
   - Chests are real buttons.
2. **Opening a closed chest:**
   - The lid lifts and a few sparkles appear (instant under reduced motion).
   - Then the **incoming call screen**: a phone-style card with the caller's avatar (pixel silhouette), "{caller} is calling…", a soft pulse, and **Answer** / **Not now**.
   - No ringtone, no autoplay.
3. **Answer:**
   - The **in-call screen** shows the caller's name, the call timer, pause/play, a progress bar, and **End call**.
   - Audio starts only after Answer is pressed, so browsers allow it.
   - Answering records the opening (`POST /calls/open`).
4. **End call:** back to the field, where that chest is now open.
5. **Opened chests stay open** until the person presses **Reset treasures**, which asks "Close all the chests again?" first, then calls `POST /calls/reset`.

### Playback and errors
- **Drive audio** plays through `<audio src="https://drive.google.com/uc?export=download&id=<id>">`.
- **If that fails**, the call screen embeds Drive's own player instead (`https://drive.google.com/file/d/<id>/preview`), with "Playing through Google Drive".
- **If Drive says no:** "This recording can't be played. Check it's shared as 'Anyone with the link'."

### Gentle guardrails
- The page says these are recorded messages, not a live line.
- A **Find support** link (`SupportSheet`) is always visible.
- No counters of calls opened.

### Optional extras
- A small phone booth on the island that opens `/calls`.
- An optional transcript field for each call, for people who can't listen right now.

### Tests and checks
- **API:** Drive link parsing, the limit of 10, opening once per key, reset, and user isolation.
- **Vitest:** the Drive link parser and the playback fallback choice.
- **Browser:** desktop and 375 px, keyboard only, and reduced motion.

---

## Guardrails (every phase)
- **Gentle copy only:**
  - never "you missed…", no streaks, no styling for empty days;
  - quests are optional and reset quietly;
  - the companion never shames, diagnoses or gives advice.
- **Heavy moods** always offer "Find support" (`components/SupportSheet.jsx`).
- **Celebrations** are small and dismissible, and respect `prefers-reduced-motion` and the celebration, quest and chatter settings.
- **Accessibility:**
  - every visual control is a real button or input with a keyboard path;
  - visible focus;
  - `aria-live` for status text.
- **API conventions:**
  - Zod validation through the `validate` middleware (`req.valid`);
  - every query filtered by `req.userId`, with 404 for another user's records;
  - errors shaped as `{ error, issues }` via `HttpError`.
- **Comments** are short and explain why.
- **Phones:** every page must work at 375px wide with no sideways scroll.

## Working notes
- **Stack:**
  - `apps/api`: Express 5, Drizzle/Postgres, Zod 4, JWT cookie sessions.
  - `apps/web`: React 19, Vite, react-router, TanStack Query 5, plain CSS.
- **Dev servers:** the owner runs them: API on port 4000, web on 5173. Don't start or stop them.
- **Tests:**
  - `npm test` at the root runs the API tests (Node test runner, real DB), then the web tests (Vitest).
  - Web build: `npm run build` in `apps/web`.
  - Test accounts use `@auth-test.invalid` emails with the password in `apps/api/test/helpers.js`.
- **Migrations:**
  - `npx drizzle-kit generate --name=<name>` in `apps/api`, then `npm run db:migrate`.
  - Hand-edit the SQL when existing rows need backfilling.
- **Line endings:** several files use CRLF (for example `README.md`, `auth.js`, `schema.js`, `settings.js`, `EntryEditorPage.jsx`). Keep their line endings when editing.
- **After each phase:**
  - Update the README (the "Build phases" list and the API table).
  - Add `docs/implementation-timeline/YYYY-MM-DD-phase-N-<name>.md` with: Built, Fixed while checking, Checked by hand, Tests, Not done yet.
- **Free hosting** (Phase 13): Render (web and API, one service), Neon (Postgres), Brevo (SMTP), cron-job.org (letter delivery every 15 minutes), Google Drive (audio links). Nothing here may need a paid plan or a stored card.
- **Commits:** don't commit unless asked. The owner commits.
