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
| 16 | One island: no sidebar, one parchment theme for every house, profile (persona, bio, email, password) | built, waiting for the owner's check |
| 17 | See the whole island: no panel covers a house; drag, pinch and zoom | built, waiting for the owner's check |
| 18 | Voicemails you may need (renamed from Calls); the post office: Messages you may read | built |
| 19 | Room to breathe on a bigger island, Voicemail by category, the letter mailbox, the jar house | built, waiting for the owner's check |
| 20 | Owner's fixes after 19: jar note pop-up, one voicemail button, tidy study filters, sign-up without email confirmation | built, waiting for the owner's check |
| 21 | Island theme setting: Garden or Forest | built, waiting for the owner's check |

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

## Phase 16: One island, no sidebar, and a profile you can dress
Today the app looks like two products. The island, Calls and the sidebar use the parchment/pixel palette (`--panel`, `--ink`, `--font-pixel`). The other houses (study and entry editor, garden, paint shed, tower, settings) use the plain Figtree tokens (`--bg`, `--surface`, `--text`), which turn dark in OS dark mode. The sidebar also repeats what the island already does, because the island *is* the menu.

Decided with the owner:
- Calls gets its own building on the island.
- The theme (light/dark/system) and accent pickers are removed: parchment everywhere.
- The profile picture is a preset pixel persona, not an upload.

### 16a. No sidebar
- **`AppLayout.jsx`:** remove `NAV_ITEMS`, the phone topbar/drawer and `aside.sidebar`. Keep `IdleWarning` and `VerifyEmailBanner`. Delete the sidebar CSS in `index.css`; `.main` goes full width.
- **Sign out:** moves to Settings ("Leave the island") and to a small door button in the HUD next to the gear.
- **The phone booth:** a new building in `islandMap.js` (`key: 'phone'`, `to: '/calls'`), plus `PLACES.phone` ("The phone booth" / "Calls you may need") and a companion line for it. The place buttons under the map pick it up.

### 16b. Every house looks like the island
- **One palette.** The plain tokens point at the parchment ones:
  - `--bg` → `--paper`
  - `--surface` → `--panel`
  - `--surface-2` → `--panel-2`
  - `--text` → `--ink`
  - `--text-muted` → `--ink-soft`
  - `--accent` → `--leaf`

  Delete the dark-theme blocks and the `data-accent` overrides. `AuthGates.jsx` stops setting `data-theme`/`data-accent`. The `theme` and `accent` columns stay in the database, unused, so there's no destructive migration.
- **`components/RoomHeader.jsx`:** one header for every room:
  - the wooden "← Back to my little world" sign;
  - a sign-style crumb on sub-pages (*My little world › The study › Friday, Dec 11*);
  - the title in the pixel font;
  - an optional slot on the right (for example "Saves on its own as you write").

  It replaces the current pair of the back sign and the plain "Back to memories" link.
- **Shared parchment pieces in `index.css`:**
  - `.card` (panel, wood border, offset shadow);
  - wooden `.btn` variants matching `.pill-btn`;
  - `.input`/`select`/`textarea`/date inputs on `--paper-2` with ink text and a 2px focus ring.

  Then sweep `journal.css`, `calendar.css`, `moods.css`, `letters.css` and `settings.css` to use them. `calls.css` is the reference.
- **Same flow everywhere:**
  - list rooms: RoomHeader → intro line → main action → content;
  - editors: RoomHeader with a crumb and the save pill → fields in cards.

### 16c. Profile: picture, username, email, password, bio
- **Personas:** `features/profile/personas.js` holds 8 presets: sprout, ember, tide, plum, moss, dusk, honey, frost. Each one recolours the `PERSON` sprite's hair, skin and shirt.
  - `spriteUrl()` takes `{ persona }` instead of the accent.
  - The HUD avatar, the walking player and the profile card all use it.
- **API:**
  - Migration `0006_profile`: `users.bio` (≤ 280 characters, a CHECK) and `users.persona` (default `'sprout'`).
  - Both are in `publicUserColumns` and the export.
  - `PATCH /settings` accepts `bio` and `persona` (`bioSchema`, `personaSchema` in `validators.js`; the persona keys must match the web list).
  - New `POST /auth/email` `{ currentPassword, email }`:
    - a wrong password → 400 on `currentPassword`;
    - the same email → 400 on `email`;
    - a taken email → 409 on `email`;
    - success clears `emailVerifiedAt` and sends a "confirm your new address" link;
    - returns the `/auth/me` shape;
    - uses the password-change rate limit.
- **Settings → Profile** (first section, `#profile`; the HUD gear links here):
  - a persona grid (radio buttons, saves at once);
  - display name, username and bio (with a 280-character counter);
  - time zone and "Send letters to" in a small group under it.
- **Settings → Email:** the current address and whether it's confirmed, then a change form (new email + current password).
- **Settings → Password:** unchanged.
- **Settings → Leave the island:** sign out.
- **HUD:** shows the bio under the name, on one line.

### Tests and checks
- **API (`account.test.js`):**
  - bio and persona round-trip through `/auth/me`;
  - a bio over 280 characters → 400;
  - an unknown persona → 400;
  - isolation between users;
  - change email: wrong password, taken email, success resets verification, signed out → 401;
  - the export includes bio and persona.
- **Browser:**
  - no sidebar anywhere, at desktop and 375px;
  - each house has the same header, cards, buttons and inputs, even with the OS in dark mode;
  - walking to the phone booth opens Calls;
  - choosing a persona changes the HUD and the walker;
  - contrast checks on the new token pairs;
  - keyboard pass on the persona grid.

---

## Phase 17: See the whole island (`Island.jsx`, `camera.js`, `Hud.jsx`, `island.css`)
Two problems on the island, from the owner's screenshot:
- **The HUD covers houses.** The profile, mood, date and quest cards are drawn on top of the map. They hide the garden's top edge, part of Home and the tower (Time capsule) almost entirely.
- **The island can't be moved or zoomed.** Its scale comes from the frame's width only. On a phone it opens close-up and only follows the person, so you can't look over at the garden without walking there.

### 17a. No panel covers a house
- **The HUD is one strip along the top.**
  - On wide screens the profile and the mood card sit side by side.
  - The quests fold behind the ⭐ button in the same row as the date, ⚙️ and 🚪, and open as a dropdown at every width. Before, they only folded on phones.
  - On phones the profile and mood stack, and the date row wraps.
- **The island is laid out between the HUD and the dialogue.** `Island.jsx` measures the HUD and the dialogue box (ResizeObserver). The map's top edge starts under the HUD, and its bottom stops above the dialogue.
- **Wide frames (600px and up) show the whole island.**
  - The frame grows tall enough for HUD + island + dialogue room, up to the window's height.
  - The scale is the biggest that fits: a whole number from 2× (square pixels), never below 1.25×.
  - It's centred when there's room either side.
- **Phones** keep the CSS height, open at 1.25× (people big enough to tap) and follow the person.

### 17b. Drag, pinch and zoom
- **Drag** (one finger or the mouse) looks around. A press that moves less than 8px is still a tap, which walks there. Taps walk on release now, not on press, so a drag never starts a walk.
- **Pinch** with two fingers zooms around the point between them.
  - From 4× down to the whole island: the island's width on phones, the fit scale on wide screens.
  - Trackpad pinch (ctrl + scroll) does the same on a computer; plain scrolling still scrolls the page.
- **Buttons under the map:** − / + / "Whole island". **Keys** on the focused island: `+` `-` and `0` (whole island). Every gesture has a button or key alternative.
- **The map never slides off.** It's centred on an axis where it fits and edge to edge where it doesn't (`boundAxis`).
- **Walking hands the camera back.** After you look around, walking out of the part in view makes the camera follow the person again.
- While a finger is down, and on the frame where the scale changes, transitions are off, so the island stays under the finger. `touch-action: none` on the map keeps the browser from scrolling or zooming the page instead.

### Tests and checks
- **`camera.test.js` (Vitest):**
  - a wide screen fits the whole island between the HUD and the dialogue at a whole-number scale;
  - a short laptop screen stays at 1.25×;
  - a phone opens at 1.25× and can zoom out to the island's width;
  - `boundAxis` centres or clamps;
  - `zoomAround` keeps the point under the fingers still.
- **Browser** (the owner's servers):
  - desktop: every house and sign is visible with no card over it, and the quests dropdown opens and closes;
  - 375px: drag to the garden, pinch out to the whole island, tap still walks, the D-pad still works;
  - keyboard: `+` `-` `0` and the zoom buttons;
  - reduced motion: no easing.

---

## Phase 19: Room to breathe, Voicemail by category, the mailbox, and the jar house
The owner asked for four things:
- **Space on the island.** Home, the study and the post office touch, and the post office's sign covers the study.
- **Voicemail.** The chests should be grouped by category (the owner sends the categories later), and "Leave a voicemail" should open a pop-up with the add form.
- **Letters to myself, with notice.** A small icon in front of the tower shows how many letters have arrived. The tower gets a Mailbox menu beside writing.
- **A new jar house.** A jar full of notes: **Pick one**, a hand lifts a note out, and it unfolds to read. The notes live in the database: curated notes for everyone, plus private notes only their writer can pick.

Decided with the owner:
- **The jar:** its own house; the post office stays as it is.
- **The island:** bigger.
- **Voicemail:** categories plus a pop-up; the `/calls` route and API paths stay.
- **Notices:** in the app only, with no browser notifications.

### 19a. A bigger island with room around every house (`islandMap.js`)
- **Size:** about 34 × 20 tiles, from 30 × 18. `camera.js` reads the size, so fit and zoom follow on their own.
- **Rules,** checked by `islandMap.test.js`:
  - every building and the garden fence has 1 free tile on each side;
  - each sign has a clear box, the 2 rows above its house, as wide as the house plus 1 tile each side, with no building or garden in it;
  - every door is still reachable.
- **Layout:**
  - Home, the study and the post office sit in a row with 2-tile gaps.
  - The jar house sits south of the lane.
  - The tower and the phone booth stay on the east bank.
- **Decoration glows** are placed relative to their building (`{ at: 'home', dx, dy }`), so moving a house moves its lamp.
- **Fix:** with companion chatter off, walking to the phone booth or post office did nothing. The route map is now built from `BUILDINGS`.

### 19b. Voicemail by category, and "Leave a voicemail" in a pop-up (`CallsPage.jsx`)
- **Categories:**
  - They live in `features/calls/categories.js`, mirrored in the API's `VOICEMAIL_CATEGORIES`.
  - Until the owner sends the real ones, there's one placeholder, `general` ("For any day").
  - Ready-made chests and your own voicemails each carry a category: a new `calls.category` column; `POST /calls` accepts `category`, and an unknown one is a 400.
- **The page:**
  - The title and intro, then one section of chests per category.
  - "Leave a voicemail" opens a `<dialog>` (a bottom sheet on phones) with the existing form plus a Category select.
  - "Close all the chests" stays at the bottom.
- **Wording:**

  | Now | Becomes |
  |---|---|
  | "{caller} is calling…" | "A voicemail from {caller}" |
  | Answer | Listen |
  | End call | Stop |
  | "Add your own call" | "Leave a voicemail" |
  | "Reset treasures" | "Close all the chests" |

  "Who is calling?" stays.

### 19c. The mailbox: letters arrived and arriving
- **API:** `GET /home` adds `mailbox: { ready, soon }`.
  - **ready:** sealed letters whose day has come and that aren't opened.
  - **soon:** scheduled letters due within 7 days.
  - Each carries id, subject and date only, never the body.
- **On the island,** in front of the tower:
  - a small envelope on a post, with a bubble showing **how many letters have arrived**;
  - a faint envelope when one is arriving within 7 days and none has arrived;
  - nothing otherwise.
  - Tapping it walks to the tower.
  - The tower's window glows while a letter waits.
  - The tower's place button says it for screen readers.
- **The tower:**
  - Two tabs: **Mailbox** (Ready to open, Arriving soon, Sealed, Opened) and **Write to future me** (presets and drafts).
  - `#mailbox` and `#write` pick a tab.

### 19d. The jar house: notes you may pick (`JarPage.jsx`, `routes/jar.js`)
- **Database:** a `jar_notes` table:
  - `owner_id` null = curated, otherwise private to that person;
  - `key`, unique, for curated notes;
  - `body`, up to 400 characters;
  - `source`, up to 120 characters.
- **Curated notes** are in `apps/api/src/db/jarNotes.js` and upserted by `key` when the API starts. Edit that file to add more.
- **API:**
  - `GET /jar` → `{ total, mine, limit }`
  - `GET /jar/pick?avoid=` → one random note from curated + your own
  - `POST /jar` → your own note, up to 50
  - `DELETE /jar/:id` → your own only
  - The export includes your notes.
- **Page:**
  - A pixel jar filled with folded notes.
  - **Pick one:** a hand reaches in, lifts a note out, and it unfolds to show the note and "Source: …". Under reduced motion, the card simply appears.
  - "Pick another" and "Put it back".
  - "Add a note of your own" (only you will pick it), with your notes listed and deletable.
  - Find support.

### Tests and checks
- **API:**
  - jar: curated notes are there, pick never returns another user's note, `avoid`, validation, the limit, deleting, export, signed out;
  - mailbox: ready, soon, neither, and no bodies;
  - voicemail category.
- **Web:** map spacing and sign boxes, reachability with the jar, `isArrivingSoon`, the camera numbers.
- **Browser:**
  - the island has gaps and clear signs;
  - the envelope count in front of the tower;
  - tower tabs by keyboard;
  - jar animation, with and without reduced motion;
  - the voicemail pop-up (Escape, focus) and the 375px bottom sheet.

---

## Phase 20: Owner's fixes after Phase 19

The owner checked Phase 19 and sent four issues (screenshots). Each one is also listed in `docs/ISSUES-CHANGELOG.md`.

1. **The jar's "Add a note of your own" form sat open on the page.** It becomes a button that opens a pop-up, like "Leave a voicemail".
   - The pop-up is shared: `components/FormSheet.jsx` (a `<dialog>` with `showModal()`, a bottom sheet on phones). The CSS moved from `calls.css` (`.voicemail-sheet`) to `index.css` (`.form-sheet`), and the voicemail pop-up uses it too.
   - The section is now "Your own notes": the intro, the button (disabled at 50, with the limit message), the "Your note is in the jar." status, and the list.
2. **Two "Leave a voicemail" buttons did the same thing.** Only the top one stays; the bottom row keeps "Close all the chests", shown once a chest has been opened.
3. **The study's filters looked untidy.** `journal.css`:
   - the mood chips are one row that scrolls sideways (with room for focus rings);
   - search, tag, from and to sit on one line, each 44px tall so the labels line up (flex, not the old two-column grid under 1100px);
   - on phones (≤560px): search, then tag, then the two dates side by side.
4. **Sign-up.**
   - The card says "Create your little world" and "This is your little world. Only you know what you're going through, and only you will ever see what you keep here."
   - The name hint says any name will do; the email hint says it doesn't have to be real (something like me@example.com) and that nothing is sent to it.
   - **No email confirmation.** `POST /auth/register` and `POST /auth/email` no longer send a link, and the reminder banner (`VerifyEmailBanner`) is gone.
   - Confirming stays possible but optional: Settings → Email has **Send me a link to confirm it** (the existing `/auth/verify-email/resend`). It only matters for letters by email, which still go to the account's own address only once it's confirmed, so the app never emails a made-up address that belongs to somebody else.

Tests: `verification.test.js` checks that sign-up and an email change send nothing, and that a link asked for from Settings confirms once, replaces older links, and expires.

---

## Phase 21: Island theme (Garden or Forest)

The owner asked for a theme setting: **Garden** (the look so far) or **Forest**, where everything turns into a forest: trees, greens and the rest.

- **The setting.** A new `settings.island_theme` column (`garden` | `forest`, default `garden`, migration `0008`), returned by `/auth/me` and `/settings` and saved with `PATCH /settings { islandTheme }`. The old unused `theme` (system/light/dark) and `accent` columns stay as they are.
- **Applying it.** `features/settings/islandTheme.js` sets `<html data-island="forest">` and remembers the choice in `localStorage`, so `main.jsx` applies it before the first paint (no inline script: the CSP forbids it) and the sign-in pages match. `AppLayout` re-applies it whenever the saved setting changes.
- **Settings → Your island's look.** Two radio cards with a small preview each. Picking one saves at once and changes the look straight away; a failed save rolls it back.
- **Colours.** `:root[data-island='forest']` in `index.css` overrides only the palette tokens: moss ground, pale leaf paper, bark wood, pine buttons, teal water. Hard-coded creams and woods in the stylesheets became tokens, so every room follows. Garden keeps its exact values.
- **The island becomes a village in a forest valley** (the owner's follow-up: "not only colours: like a forest, mountains, the houses like a village in the forest"). `buildIsland(…, { theme })` in Forest:
  - the sea becomes dense **woods** (the pack's tree-cluster tile, repeated), so the island is a clearing in a forest; the frame and the welcome page around it are dark woods instead of sea;
  - the top two rows become a **mountain range** (drawn in code: rock lit and shaded, snow on the tall peaks, pines at the foot), and the river **falls out of the mountains** as a waterfall;
  - every house gets **wooden walls** (stone walls, doors and windows swap to their wooden twins), and the canvas recolours the roofs to **moss** (slate) and **thatch** (red tiles) in a forest copy of the tile sheet;
  - round trees and bushes become **dark pines** (the pack fills pines with the grass's own green, so the forest copy deepens them), more pines and a few **logs** fill free grass, and some wild flowers become mushrooms (earned flower beds stay flowers);
  - the ground is shaded darker, water is teal, and fireflies drift over the map (still under reduced motion).
  The Settings card for Forest shows mountains and dark pines.
- **Tests.** `account.test.js`: default, round-trip and a bad value. `islandMap.test.js`: reachability, spacing and the mailbox tile hold for both themes; Forest has no round trees, has mountains along the top (except the river), woods where the sea was, only wooden walls and some logs; Garden has no woods or mountains.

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
