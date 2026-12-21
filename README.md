# untold story, someday
untold-story-someday-git-main-yussyafridayusfis-projects.vercel.app

A private, multi-user journal that looks like a small pixel game. Each person gets their own island, **My little world**. They walk around it, a companion asks how they are, and each building on the island is a part of the journal: memories, a mood calendar, their emotions, letters to their future self, voicemails for hard moments, and a jar of little notes to pick from.

It's built to be gentle. There are no streaks and no "you missed a day". Quests are optional and reset quietly, and every heavy moment offers **Find support**.

## Features

Images are in [`docs/images/`](docs/images/). To take them again from the running app, see [Taking the screenshots](#taking-the-screenshots).

### My little world (the island)

![The island: houses with their signs, the HUD strip along the top and the companion's dialogue at the bottom](docs/images/island.png)

- **A walkable pixel island.** To move, tap or click a spot, or use the arrow keys, WASD or the on-screen D-pad on phones. Walking up to a house's door offers to go in. The place buttons under the map do the same.
- **Look around.** Drag to look around and pinch to zoom. On a computer you can also use ctrl + scroll, the − / + / "Whole island" buttons, or the `+` `-` `0` keys.
- **The HUD strip** shows:
  - your character, name and bio;
  - how far through the year you are, and today's mood;
  - the date, ⚙️ settings and 🚪 sign out;
  - the optional ⭐ quests.
- **The companion** (a cat or another animal, picked on the first visit) asks how you are in a scripted dialogue and saves your answer as a check-in.
- **Under the map:** the last 14 days of moods and your newest memories.
- **Celebrations** are small and respect reduced motion. Achievements add decorations to the island.
- **A mailbox by the tower.** When a letter to yourself has arrived, a small mailbox with a count stands in front of the tower and the tower's window glows. A faint mailbox with no number means one arrives within a week. Every house has room around it, so no sign covers another house.

<img src="docs/images/island-phone.png" alt="The island on a phone, close-up and following the person" width="300">

### The study: Memory collection

![The Memory collection: memory cards with mood-coloured tape, filtered by mood](docs/images/study.png)

- Your memories, shown as a scrapbook of tilted cards with mood-coloured tape.
- Search them, and filter them by mood. The mood chips sit on one row (it scrolls sideways), with search, tag and dates on one line below.

![The entry editor: a pinned question card, the mood grid, the energy battery and the save status beside the room signs](docs/images/entry-editor.png)

- **The editor** has:
  - a question card you can swap ("Show another") or skip ("Write freely");
  - an emoji mood grid and an energy battery;
  - saving on its own as you write, with the status shown beside the room signs.

### The garden: Memory garden

![The Memory garden: a month of flowers, seeds and plain soil, with the selected day's plot card](docs/images/garden.png)

- A month calendar where each day shows how it went:
  - a day with memories grows a flower in that day's main mood colour, bigger with more memories;
  - a day with only check-ins shows a seed;
  - an empty day is plain soil.
- The plot card lists the day's memories and check-ins, and offers "Plant a memory for this day".

### The paint shed: My emotions

![My emotions: mood cards with emoji, usage bars and "Felt 9 times this past month"](docs/images/paint-shed.png)

- Your moods as cards, each with its emoji, a usage bar, "Felt 9 times this past month" and "Last felt 3 days ago".
- Add, edit and reorder them, with an emoji grid, colour swatches and a live preview.

### The tower: Time capsule

![The Time capsule: letters on shelves, ready to open, sealed with wax, opened, and a drafts tray](docs/images/tower.png)

- Two tabs: **Mailbox** and **Write to future me**. The tower opens on Mailbox when a letter has arrived or arrives within a week.
- **Mailbox** holds the shelves: ready to open (glowing), arriving soon (within a week), sealed with wax ("opens in 11 months") and opened.
- **Write to future me** holds the ways to start a new letter and the drafts tray.
- On its day, a letter opens in the app. It's also emailed to you if you chose "Email it to me".

![The letter editor: writing-prompt chips, the date it opens and "Email it to me"](docs/images/letter-editor.png)

- **The letter editor** saves drafts on its own, offers writing-prompt chips, and lets you pick the day the letter opens.

### The phone booth: Voicemails you may need

![Voicemails you may need: treasure chests on a shelf for each category, with Leave a voicemail](docs/images/phone-booth.png)

- Treasure chests on a shelf for each category. Opening one shows "A voicemail from {caller}", and nothing plays until you press Listen.
- **Leave a voicemail** opens a pop-up (a bottom sheet on phones) to add one of your own from a Google Drive link, with its category. Up to 10.
- The page says these are recordings, not a live line, and "Find support" is always there.

### The jar house: Notes you may pick

![Notes you may pick: a pixel jar full of folded notes, and a picked note with its source](docs/images/jar.png)

- A jar full of folded notes. **Pick one**: a hand reaches in, lifts a note and unfolds it, with where the thought comes from underneath. Under reduced motion the note just appears.
- "Pick another" never gives the same note twice in a row; "Put it back" closes it.
- **Add a note of your own** opens a pop-up (a bottom sheet on phones). Up to 50; only you ever pick them, and you can take them out again.

### The post office: Messages you may read

- A short note picked at random from a gentle list. "Another message" picks a different one, and nothing is sent or saved.
- "Find support" is always there.

### Settings and profile

![Settings: Your profile with the 8 pixel characters, name, username and bio](docs/images/settings-profile.png)

- **Your profile:**
  - pick one of 8 pixel characters (it's you on the island);
  - your name, username and a bio of up to 280 characters.
- **Your account:** change your email or your password, and set your time zone. Confirming your email is optional, with a button here; it only matters for getting letters by email.
- **Your island's look:** Garden (warm paper, round trees and flowers) or Forest. Picking one changes everything at once and is saved to your account; this browser also remembers it, so the sign-in page matches.
- **Your companion:** its kind and name, plus switches for quests and celebrations.
- **Support and data:**
  - a person you trust, shown in Find support;
  - your achievements, as badges;
  - download all your data as JSON;
  - sign out ("Leave the island").

#### The Forest look

![Settings: Your island's look, with the Garden and Forest cards](docs/images/settings-look.png)

![The island in the Forest look: a wooden village with moss and thatch roofs in a clearing, dense woods all round, mountains along the top with the river falling out of them](docs/images/island-forest.png)

Forest turns the island into a village in a forest valley: dense woods where the sea was, a snowy mountain range along the north with the river falling out of it, wooden houses with moss and thatch roofs, dark pines and logs, a shaded forest floor with mushrooms (flower beds you earned stay flowers), teal water, and fireflies drifting over the woods (they hold still if you prefer reduced motion). Every room follows: moss behind the pages, pale leaf paper, bark-brown wood and pine-green buttons. The colours are only the tokens in `index.css` under `:root[data-island='forest']`, so a new room gets both looks for free.

![The study in the Forest look](docs/images/study-forest.png)

### Signing in

![The sign-in page](docs/images/sign-in.png)

- Sign in with a username or an email.
- Sign-up tells you this is your little world, that any name will do, and that the email doesn't have to be real (it's only for signing in). Nothing is emailed at sign-up.
- You're signed out automatically when idle, after a warning.

### Taking the screenshots

The images come from the real app, signed in as an account you choose. Use one with a few memories, moods and letters (including one draft, which the letter editor shot opens), and a companion already picked. The script only looks: it doesn't save anything.

1. Install the browser once: `npm install`, then `npx playwright install chromium`.
2. Start the app: `npm run dev`.
3. In a second terminal, run the script.

   PowerShell:
   ```powershell
   $env:SHOT_LOGIN='you'; $env:SHOT_PASSWORD='...'; npm run screenshots
   ```

   Git Bash or another Unix shell:
   ```bash
   SHOT_LOGIN=you SHOT_PASSWORD=... npm run screenshots
   ```

It writes `docs/images/*.png`: every page at 1280×860, and the island again at phone size (390×844). Set `BASE_URL` if the web app isn't on `http://localhost:5173`.

## How it's built

- **API** (`apps/api`): Express 5, Drizzle ORM on Postgres, Zod validation, bcrypt passwords and a JWT session in an httpOnly cookie. Tests use `node --test` against a real database.
- **Web** (`apps/web`): React 19, Vite, React Router, TanStack Query and plain CSS. The island is a canvas of CC0 pixel tiles (Kenney's Tiny Town) with sprites drawn in code. Tests use Vitest.
- **Hosting:** one free Render service, with Neon for Postgres, Brevo for email and cron-job.org for the letter scheduler (see [Deploy](#deploy-free)).

Monorepo:

```
untold-story-someday/
├─ apps/
│  ├─ api/                    Express (ES modules) + Drizzle + Postgres
│  │  ├─ drizzle/             generated SQL migrations (drizzle-kit)
│  │  ├─ drizzle.config.js
│  │  ├─ test/                integration tests (node --test)
│  │  └─ src/
│  │     ├─ index.js          server start + graceful shutdown
│  │     ├─ app.js            helmet, CORS, JSON, cookies, routes under /api; serves the web build in production
│  │     ├─ config.js         env validation (Zod)
│  │     ├─ db/               schema.js, pool, signup seed (default moods)
│  │     ├─ lib/              session (JWT cookie), password (bcrypt), validators, mailer, letterDelivery
│  │     ├─ middleware/       requireAuth, validate, rate limits, error handler
│  │     └─ routes/           one file per area; internal.js for the scheduler
│  └─ web/                    React + Vite + React Router + TanStack Query
│     └─ src/
│        ├─ features/         island (map, camera, sprites), companion, entries, calendar, moods,
│        │                    letters, calls, settings, profile (personas), progress, auth
│        ├─ components/       app layout, room signs, auth gates, form parts, Find support
│        ├─ pages/            one page per room
│        └─ styles/           index.css (the parchment palette and shared pieces), one file per room
├─ docs/                      PLAN.md, implementation-timeline/, images/
├─ scripts/                   backup.sh (pg_dump), screenshots.mjs (README images)
├─ docker-compose.yml         Postgres 17
└─ .env.example               one env file for compose, API and Vite
```

## Running locally

Requirements:

- Node 20.12+ (22 recommended)
- Postgres 14+, either installed on your machine (option A) or in Docker (option B)

All commands run from the repo root. They work in PowerShell, Git Bash or any Unix shell unless noted.

### 1. Install dependencies

```bash
npm install
```

This installs both workspaces (`apps/api` and `apps/web`).

### 2. Create the env file

```bash
cp .env.example .env
```

There is one `.env` at the repo root, shared by the API, Vite and docker compose. Generate a JWT secret and paste it into `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 3. Set up the database

#### Option A: Postgres installed locally

Local development settings for this project:

| Setting | Value |
| --- | --- |
| Host | `localhost` |
| Port | `5432` |
| User | `postgres` |
| Password | `NewPassword123` |
| Database | `untold` (create it below) |

These credentials are for a local machine only. Never use them on a shared or deployed database.

Create the database once (`psql` ships with Postgres; on Windows it's in `C:\Program Files\PostgreSQL\<version>\bin`):

```bash
psql -h localhost -p 5432 -U postgres -c "CREATE DATABASE untold;"
```

It prompts for the password. You can also create the database in pgAdmin or DBeaver instead.

Then set these lines in `.env`:

```dotenv
POSTGRES_USER=postgres
POSTGRES_PASSWORD=NewPassword123
POSTGRES_DB=untold
POSTGRES_PORT=5432
DATABASE_URL=postgres://postgres:NewPassword123@localhost:5432/untold
```

The API and migrations only read `DATABASE_URL`. The `POSTGRES_*` lines are used by docker compose and the backup script, so keep them consistent.

#### Option B: Postgres in Docker

Keep the defaults from `.env.example` (user, password and database `untold`, host port `5433` so it doesn't clash with a local Postgres on 5432) and start the container:

```bash
npm run db:up        # docker compose up -d db
```

Stop it with `npm run db:down`. Data lives in the `pgdata` volume, so it survives restarts.

### 4. Create the tables

```bash
npm run db:migrate
```

Run this again whenever you pull new migrations in `apps/api/drizzle/`.

### 5. Start the app

```bash
npm run dev          # API and web app together
```

Or in two terminals:

```bash
npm run dev:api      # http://localhost:4000
npm run dev:web      # http://localhost:5173
```

Open <http://localhost:5173> and create an account. Check the API with <http://localhost:4000/health> (or `/api/health`): it returns `{ "ok": true }` when the database is reachable.

### Troubleshooting

- **`Invalid environment configuration`** when the API starts: a required variable in `.env` is missing or invalid. The message names it (usually `JWT_SECRET`, which needs at least 32 characters).
- **`password authentication failed for user "postgres"`**: the password in `DATABASE_URL` doesn't match your local Postgres. If the password contains `@`, `:`, `/` or `#`, URL-encode it in `DATABASE_URL`.
- **`database "untold" does not exist`**: run the `CREATE DATABASE` command from step 3.
- **`ECONNREFUSED ...:5432`**: Postgres isn't running. On Windows, start the `postgresql-x64-<version>` service from Services.
- **Requests fail with CORS errors in the browser**: `WEB_ORIGIN` must match the URL the web app runs on (default `http://localhost:5173`), and `VITE_API_URL` must be the API's address without `/api` (default `http://localhost:4000`; the app adds `/api` itself). Restart `npm run dev` after editing `.env`.
- **`npm run backup`** needs bash (Git Bash on Windows) and, for a local database, `pg_dump` on your `PATH`.

### Database scripts

| Command | What it does |
| --- | --- |
| `npm run db:migrate` | Apply pending migrations in `apps/api/drizzle/` |
| `npm run db:generate` | After editing `schema.js`: write a new migration (run `npx drizzle-kit generate --name=<name>` inside `apps/api` to name it) |
| `npm run db:studio` | Browse the database in Drizzle Studio |
| `npm run calls:check -w apps/api` | Check the Voicemails you may need Drive folder: it opens for anyone with the link, holds at least one recording, and each recording opens |
| `npm test` | API integration tests (`apps/api/test/`), then the web unit tests. The API tests use the database in `DATABASE_URL`, create accounts under `@auth-test.invalid` and delete them afterwards. The web tests (Vitest, `apps/web/src/**/*.test.js`) cover the companion's dialogue rules, the island map and its camera, and need no server |
| `npm run backup` | `bash scripts/backup.sh`: dump to `backups/` (see the script header for options and restore) |

## Accounts and sessions

- **Sign up** creates the user, their settings row and 12 default moods in one transaction. The browser's time zone becomes the default for the calendar.
- **Usernames** are 3 to 20 lowercase letters, numbers, dots or underscores, unique, and can be changed in Settings. People sign in with their username **or** their email in one box (anything with an @ is treated as an email). After a sign-out, the sign-in page fills in the last username used on that browser (only the username is kept; never the password). Accounts made before usernames existed got one from their email (`new@mail.com` → `new`, with `_2` and so on when two clash).
- **Email confirmation is optional.** Nothing is sent at sign-up or when the email changes, and there's no reminder banner, so a made-up address is fine. Only someone who wants letters by email presses **Send me a link to confirm it** in Settings; the link (`/verify-email?token=…`) is valid 48 hours and works once. Only a SHA-256 hash of the token is stored. Accounts made before this existed count as confirmed.
- **Sending email:** set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE` and `MAIL_FROM` for any SMTP provider, and `APP_URL` for where links point. With `SMTP_HOST` empty (the default), nothing is sent: in development the API prints each email, link included, in its terminal. Production refuses to start without `SMTP_HOST`.
- **Passwords** need at least 10 characters with a lowercase letter, an uppercase letter, a number and a symbol (max 72 bytes, bcrypt's limit). They're hashed with bcrypt (cost 12). The sign-up form shows the rules as a live checklist, and the API enforces the same rules.
- **Sessions** are a JWT in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in production) and expire after **5 minutes of inactivity** (`SESSION_MINUTES`). Every API call slides the expiry forward. The web app warns you in the last minute ("Stay signed in"), then signs you out and says why. Whatever the activity, a session ends **12 hours after sign-in** (`SESSION_MAX_HOURS`), so a stolen cookie can't be kept alive forever.
- **Changing your password** (Settings) needs the current one, keeps you signed in on that browser, and signs out every other browser: the token carries the account's `session_version`, which the change bumps, and every authenticated request checks it.
- `/auth` routes are rate-limited: 10 failed sign-ins per 15 minutes, 10 failed password changes per 15 minutes, 10 sign-ups per hour, 5 confirmation-email resends per 15 minutes, 300 requests per 15 minutes overall (per IP). Behind a reverse proxy, set `TRUST_PROXY` so limits see real client IPs. In production it defaults to `1` (one proxy, as on Render).

## API

Every path below lives under **`/api`**: `POST /auth/login` is `POST /api/auth/login`. That way no API route can clash with a page of the app (`/letters/:id` is both), which matters once one server serves both. `/health` also answers at the root.

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/auth/register` | `{ email, username, password, displayName, timezone? }` → 201 `{ user, settings, session }` + cookie. Sends no email. A taken username is a 409 on `username` |
| POST | `/auth/login` | `{ login, password }` (username or email) → `{ user, settings, session }` + cookie |
| POST | `/auth/verify-email` | `{ token }` from the emailed link → `{ verified: true }`; 400 when unknown, used or expired. No sign-in needed |
| POST | `/auth/verify-email/resend` | sends a confirmation link (Settings' button): 204, and any older link stops working; 409 when already confirmed |
| POST | `/auth/logout` | 204, clears the cookie |
| GET | `/auth/me` | current user, or 401 |
| POST | `/auth/password` | `{ currentPassword, newPassword }` → 204 + a new cookie; other sessions end. A wrong current password is a 400 on `currentPassword` |
| POST | `/auth/email` | `{ currentPassword, email }` → `{ user, settings, session }`; the new address starts unconfirmed and nothing is sent to it. A wrong password is a 400 on `currentPassword`, the same email a 400 on `email`, and a taken one a 409 on `email` |
| GET | `/settings` | `{ user, settings }` |
| PATCH | `/settings` | any of `{ displayName, username, bio, persona, timezone, defaultLetterEmail, theme, accent, islandTheme, companionKind, companionName, questsEnabled, celebrationsEnabled, companionChatter, supportContact }`; an empty `defaultLetterEmail` clears it, and an empty or blank `supportContact` is stored as `null`; a taken `username` is a 409; `bio` is up to 280 characters (empty clears it) and `persona` is one of `sprout, ember, tide, plum, moss, dusk, honey, frost` → `{ user, settings }`. `islandTheme` is `garden` or `forest` (the look picked in Settings); `theme` and `accent` are still accepted but no longer used |
| GET | `/export` | everything you own as one JSON download (`format: 4`): account, settings, moods, entries with mood and tags, letters in full, check-ins, quests and achievements, your voicemails (with category) and your own jar notes. No password hash |
| GET | `/checkins` | `?from&to` → `{ items }`, newest first |
| POST | `/checkins` | `{ moodId?, intensity?, energyLevel?, note? }` → 201 `{ checkin, earned }`; a mood, your own words (note, up to 280 characters), or both; dated on your own today; completes the `check_mood` quest. Words alone don't change today's mood on the island |
| DELETE | `/checkins/:id` | 204 |
| GET | `/progress` | `{ quests, achievements, decorations, totals }`; achievements earned before this existed are added quietly (already seen) |
| POST | `/progress/achievements/seen` | `{ keys }` → 204, after the celebration was shown |
| GET | `/home` | the island in one call: day of year, chapter and its title, days since the last visit, today's mood, quests, 14-day mood journey, 4 recent memories, letters ready to open, `mailbox: { ready, soon }` (letters arrived and unopened, and letters arriving within 7 days, each `{ id, subject, deliverAt }`, never the body), unseen achievements, decorations |
| GET | `/health` | `{ ok: true }` when the DB answers |
| GET | `/moods` | all your moods in order, archived included, each with `entryCount` (entries ever), `last30Count` (entries and check-ins together over today and the 29 days before, in your time zone) and `lastUsedAt` (the last day, `YYYY-MM-DD`, an entry or check-in used it, not counting future-dated entries; `null` if never) |
| POST | `/moods` | `{ name, emoji, color }` → 201; added at the end; 409 if the name exists |
| PATCH | `/moods/:id` | any of `{ name, emoji, color, isArchived }` |
| PUT | `/moods/order` | `{ ids: [...] }` in the new order → 204 |
| DELETE | `/moods/:id` | always 400: moods are archived, never deleted, so past entries keep them |
| GET | `/entries` | `?from&to&moodId&tag&q&page&pageSize` (max 50) → `{ items, page, pageSize, total, totalPages }`; items carry an `excerpt`, not the full text |
| GET | `/entries/:id` | one entry with `content`, `mood` and `tags` |
| POST | `/entries` | `{ entryDate, title?, content?, moodId?, moodIntensity?, energyLevel?, tags? }` → 201 |
| PATCH | `/entries/:id` | any of the same fields; `tags` replaces the whole list |
| DELETE | `/entries/:id` | 204 |
| GET | `/tags` | tags in use, with `entryCount` |
| GET | `/calendar?month=YYYY-MM` | one query: the days of that month that have entries, check-ins or letters due, as `{ date, entryCount, entries: [{ id, title, excerpt, mood, moodIntensity }], checkinCount, checkins: [{ id, intensity, energyLevel, note, createdAt, mood }], latestMood, letterCount }`. `latestMood` is the mood of the day's latest check-in that named one, or `null`. Check-ins are on the user's own day (stamped when made); letters are placed on days in the user's time zone; drafts are left out |
| GET | `/letters` | your letters without bodies, each with `phase`, `lockAt`, `canEdit`, `canSchedule`, `canCancel`, `canDelete`, `sealed` |
| GET | `/letters/:id` | one letter; `body` is `null` while it is sealed. Once its day has come it also carries `writtenOn` (the day it was written, in the user's time zone) and `writtenMood` (`{ id, name, emoji, color }`, the mood felt most in entries and check-ins from 3 days before to 3 days after, or `null`) |
| POST | `/letters` | `{ subject?, body?, recipientEmail?, deliverAt? }` → 201 draft |
| PATCH | `/letters/:id` | same fields; a draft any time, a scheduled letter only until 24 hours before `deliverAt` (409 after); never once its day has come |
| POST | `/letters/:id/schedule` | seals a draft; needs a body and a future `deliverAt`. With a `recipientEmail` a copy is emailed on the day; without one it only opens in the app |
| POST | `/letters/:id/open` | once its day has come (`due`, `sending`, `sent` or `failed`): records the first `openedAt` and returns the letter, with `writtenOn` and `writtenMood`; 409 before then |
| POST | `/letters/:id/cancel` | a scheduled letter goes back to a draft |
| DELETE | `/letters/:id` | 204; anything except a letter being sent |
| GET | `/calls` | `{ calls, opened, limit, recordings }`: your own voicemails (`{ id, title, callerName, driveFileId, category, createdAt }`), the keys of chests you've opened, the limit (10), and the shared folder's recordings (`{ status: 'ready' \| 'empty' \| 'unreachable', files: [{ id, name }] }`) |
| POST | `/calls` | `{ title, callerName, driveLink, category? }` → 201. `category` is one of the voicemail categories (`general` for now, the default; anything else is a 400). The link must be a Drive file link (`/file/d/<id>/…`, `open?id=`, `uc?id=`) that opens for anyone (checked with Drive first: 400 on `driveLink` if it won't open, 503 if Drive didn't answer); only the id is saved. 409 past 10 |
| DELETE | `/calls/:id` | 204; also forgets that its chest was opened |
| POST | `/calls/open` | `{ key }`: a ready-made key or `user:<id>` (404 for someone else's). Opening twice changes nothing |
| POST | `/calls/reset` | 204; every chest closes again, the voicemails stay |
| GET | `/jar` | `{ total, mine, limit }`: how many notes you can pick (shared plus yours), your own notes (`{ id, body, source, createdAt }`) and the limit (50) |
| GET | `/jar/pick?avoid=<id>` | one random note from the shared ones and yours (never someone else's) → `{ id, body, source, mine }`; not `avoid` while another exists |
| POST | `/jar` | `{ body, source? }` → 201; `body` 1–400 characters, `source` up to 120. 409 past 50 |
| DELETE | `/jar/:id` | 204 for your own note; 404 for a shared note or someone else's |
| POST | `/internal/letters/deliver` | for the scheduler, not people: needs `Authorization: Bearer <CRON_SECRET>`, and anything else (or no `CRON_SECRET` set) is a 404. Emails up to 20 due letters → `{ sent, retried, failed }` |

Tags are stored lowercased without a leading `#` (at most 10 per entry, 30 characters each). An archived mood stays on entries that already have it but can't be newly picked. Search (`q`) matches title or text, case-insensitive, with `%` and `_` taken literally.

A letter's `phase` is one of `draft`, `scheduled` (still editable), `sealed` (inside the last 24 hours; body hidden), `due` (the date has passed, so it opens in the app, read-only, and waits for the next email run if it has a recipient), `sending`, `sent` or `failed`. The last three only describe the email copy: the letter opens in the app in all of them, and the email error is never sent to the client.

**Letter emails** (`apps/api/src/lib/letterDelivery.js`): each run first puts letters left in `sending` for over 15 minutes back in the queue (a run that died), then claims up to 20 due letters with a recipient in one `UPDATE … FOR UPDATE SKIP LOCKED`, so two runs never send the same letter. Each is emailed ("A letter from you, written on Friday, 11 December 2026", the letter, and a link to it in the app). Success sets `sent` and `sent_at`; a failure saves `last_error` and tries again on the next run, up to 5 tries, then stops at `failed`. Only counts are logged, never letter text or addresses. In the app, "Email it to me" is on for new letters once the account's email is confirmed (the address from Settings → "Send letters to"); with an unconfirmed email it is off, with a hint to confirm it. Any other address can be typed in.

**Voicemails you may need** (`apps/api/src/lib/drive.js`): the ready-made chests play a random recording from one Google Drive folder, `CALLS_DRIVE_FOLDER` (the shared `untold-audio-call` folder by default). Share the folder as "Anyone with the link" and put the audio files (mp3, m4a, aac, wav, ogg, opus, webm or flac) directly in it. A file whose name starts with a chest's key (`cant-sleep`, `a-burden`, `too-much`, `proud-of-you`, for example `cant-sleep-2.mp3`) plays only from that chest; any other file can come from any chest. The API reads the folder through Drive's public folder view (no API key) and remembers it for 10 minutes (1 minute after a problem). With no recordings, the chests say "Still being recorded". Check the folder with `npm run calls:check -w apps/api`: it fails unless the folder opens and holds at least one recording, then checks each file opens.

To try it locally: set `CRON_SECRET` in `.env` (32+ characters), restart the API, seal a letter a few minutes ahead, wait, then run `curl -X POST -H "Authorization: Bearer $CRON_SECRET" http://localhost:4000/api/internal/letters/deliver`. With `SMTP_HOST` empty, the email is printed in the API terminal. `deliverAt` is an ISO time with an offset; the web app reads and writes it in the time zone from the user's settings.

Errors are JSON: `{ error }`, plus `issues: [{ path, message }]` for validation failures (400).

## Deploy (free)

The full guide, including the web app on **Netlify** with the API on Render and other free hosts, is in [docs/DEPLOY.md](docs/DEPLOY.md). The short version follows.

One free **Render** web service runs the API, which also serves the built web app, so the site and its API share one address and the session cookie stays first-party (`Secure`, `SameSite=Lax`). Postgres is on **Neon**, email goes through **Brevo** SMTP, and **cron-job.org** calls the letter job every 15 minutes. None of these needs a paid plan or a stored card. Free tiers change, so check each one's limits before you start.

| Piece | Service (free tier) | Notes |
| --- | --- | --- |
| Web app and API | Render web service | Sleeps after about 15 idle minutes; the first visit after that takes about 30–60 s |
| Database | Neon Postgres (0.5 GB) | Doesn't expire (Render's free Postgres is deleted after 30 days) |
| Email | Brevo SMTP (about 300 emails a day) | A Gmail app password works too |
| Scheduler | cron-job.org | A free server can't run timers while asleep; the call also wakes it |

### 1. Database (Neon)

Create a project and copy its connection string. Keep `?sslmode=require` at the end. That's your `DATABASE_URL`. The tables are created by the start command below.

### 2. Email (Brevo)

Create an account, add and verify the sender address you'll send from (Senders), and create an SMTP key (SMTP & API). You'll need the SMTP login and key: host `smtp-relay.brevo.com`, port `587`.

### 3. Web service (Render)

New → Web Service → this repository, runtime Node, free instance type.

- **Build command:** `npm ci --include=dev && npm run build -w apps/web`
  (`--include=dev` because `NODE_ENV=production` would otherwise skip Vite and drizzle-kit, which the build and migrations need.)
- **Start command:** `npm run db:migrate -w apps/api && npm start -w apps/api`
- **Health check path:** `/health`
- **Environment:**

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `NODE_VERSION` | `22` |
| `DATABASE_URL` | the Neon connection string, with `sslmode=require` |
| `JWT_SECRET` | 48 random bytes: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `APP_URL` | `https://<name>.onrender.com` (where links in emails point) |
| `SMTP_HOST` / `SMTP_PORT` | `smtp-relay.brevo.com` / `587` |
| `SMTP_USER` / `SMTP_PASS` | your Brevo SMTP login / SMTP key |
| `MAIL_FROM` | `untold story, someday <you@your-verified-sender>` |
| `CRON_SECRET` | another long random string (same command as `JWT_SECRET`) |
| `CALLS_DRIVE_FOLDER` | optional: the Drive folder link for the ready-made calls (defaults to the shared `untold-audio-call` folder). Run `npm run calls:check -w apps/api` before deploying |

Leave `VITE_API_URL` and `WEB_ORIGIN` unset: the app then calls its own address. `TRUST_PROXY` defaults to `1` in production, which suits Render. Production refuses to start without `SMTP_HOST` or `CRON_SECRET`, or with the example `JWT_SECRET`.

Once it's live, open `https://<name>.onrender.com/health` (`{ "ok": true }`), then sign up, and press **Send me a link to confirm it** in Settings. The email should arrive through Brevo.

### 4. Scheduler (cron-job.org)

Create a cron job:

- **URL:** `https://<name>.onrender.com/api/internal/letters/deliver`
- **Method:** `POST`, with the header `Authorization: Bearer <CRON_SECRET>`
- **Schedule:** every 15 minutes

A call that hits a sleeping server may time out while it wakes up. That's fine: the server is awake for the next call, and letters wait until they're sent. To check, seal a letter about 20 minutes ahead and wait for it to arrive. The job's history in cron-job.org shows `{ "sent": 1, … }`.

## Security rules every route follows

- Every query on user data filters by the signed-in user's id. Updates and deletes check ownership, and another user's record returns **404**, never 403.
- All input is validated with Zod. Helmet is on. CORS only allows `WEB_ORIGIN` (comma-separated list).
- `password_hash` is never selected into a response.

## Build phases

1. **DB + auth** (done): schema for every table, migration, signup seed, auth API, sign-in/sign-up UI, sidebar shell.
2. **Moods + journal entries** (done): mood management, journal list with search, filters and pages, and an editor that autosaves every 5 seconds
3. **Calendar** (done): the **Calendar Notes** page: a month grid tinted by mood, with markers for letters due, a panel for the selected day, and arrow-key navigation
4. **Letters to the future** (done): presets, drafts, seal and schedule, editable until 24 hours before the date, then sealed; on the date the letter opens in the app. **No email is sent**; the page says so
5. **Settings** (done): name, time zone, theme and letter recipient; change password (signs out other browsers); download all your data as JSON
6. **Story-house foundation** (done): check-ins, gentle daily quests, achievements that grow the island, the `/home` story aggregate, companion and personal settings, letters that unlock in the app without an email, export format 2, and the CC0 pixel tiles
7. **The island** (done): "My little world", a walkable pixel island (tap, click, arrow keys/WASD or an on-screen D-pad) where each building opens a page; a companion picked at the first visit who asks how you are in a scripted dialogue and records a check-in; a HUD with the year's progress, today's mood and optional quests; gentle celebrations that light up the island
8. **The study** (done): the **Memory collection** as a scrapbook of tilted cards with mood-coloured tape, filtered by mood chips; an editor with a pinned question card ("Show another", "Write freely"), an emoji mood grid, an energy battery and a save pill; it opens from the companion with its question, mood or the person's own words, and the first save gets the companion's "I'll keep this safe."
9. **The garden** (done): the **Memory garden** calendar. A day with memories grows a flower in its dominant mood's colour, bigger with more memories (up to 3); a day with only check-ins shows a seed; an empty day is plain soil. The garden-plot card lists the day's memories and check-ins, offers "Find support" on a heavy day, and "Plant a memory for this day". The summary reads "Your garden bloomed on 9 days this month."
10. **The paint shed** (done): **My emotions** as cards, each with its emoji on a tinted circle, a usage bar, "Felt 9 times this past month" and "Last felt 3 days ago". Reorder with ↑/↓ or by dragging. Adding and editing happen in a side sheet (a bottom sheet on phones) with a curated emoji grid, soft colour swatches plus a custom colour, and a live preview chip
11. **The tower** (done): the **Time capsule**. Letters sit on shelves: "Ready to open" glows, "Sealed" carries a wax seal and "opens in 11 months", "Opened", and a small drafts tray. Drafts save on their own like journal entries, and writing-prompt chips start a paragraph. The email is optional. Breaking the seal unfolds the letter (instant under reduced motion) under "Written on … · 6 months ago · you were feeling anxious that week", with "Find support" when that week was heavy. Every building on the island now has a sign with its name and what's inside
12. **Settings** (done): theme plus an accent colour (sage, lavender, peach, sky, rose) that recolours buttons, highlights and your shirt on the island, in light and dark; your companion's kind and name, and switches for its greeting, the daily quests and celebrations; an optional person you trust, shown in "Find support" (`/settings#support` lands there); and **Your collection**, every achievement as a badge with what it added to the island. Ones not found yet are soft dashed outlines with a gentle hint, with no locks or percentages
13. **Letters by email, and free deployment** (done): "Email it to me" on letters (on by default once your email is confirmed); a delivery job that a free scheduler calls every 15 minutes, which claims letters safely, retries failures up to 5 times and recovers stuck sends; "Sent to your email" or "Couldn't email it, but it's here" in the Time capsule, and the letter opens on its day either way. The API moved under `/api` and serves the built web app in production, so one free Render service hosts both (see **Deploy**)
14. **A slimmer, island-themed menu** (done): the menu is a parchment signpost in the island's wood-and-paper palette with pixel-font labels and a small pixel arrow on the page you're on, and lists only **My little world** and **Settings**. Memory collection, Memory garden, My emotions and Time capsule are reached through their buildings on the island (or the place buttons under the map); the study now also offers "Look through my memories". Every page but the island starts with "← Back to my little world"
15. **Calls you may need** (done): ☎️ in the menu opens a field of pixel treasure chests. Opening one lifts the lid (with a few sparkles), then a phone-style card says "{caller} is calling…" with Answer and Not now; nothing plays until Answer. The call has a timer, pause/play and a progress bar, and falls back to Drive's own player if ours can't play the file. Ready-made chests play a random recording from the shared Drive folder; people can add up to 10 calls of their own from a Drive link, which is checked before it's saved. Opened chests stay open until "Reset treasures". The page says these are recordings, not a live line, and "Find support" is always there
16. **One island** (built; waiting for the owner's check): no menu: the island is the map. Calls has its own building, the phone booth, and every room starts with wooden signs ("← My little world › The study › A memory") that also hold the editors' save status. Every room uses the island's parchment palette, wooden buttons and paper inputs, whatever the device's dark mode; the theme and accent pickers are gone. Settings opens on **Your profile**: pick one of 8 pixel characters (it's you on the island and on your HUD card), your name, username and a short bio shown under your name on the island. You can also change your email (with your password; the new one needs confirming) and your password, and sign out there or with the 🚪 next to the ⚙️ on the island
17. **See the whole island** (built; waiting for the owner's check): the HUD is a strip along the top and the quests fold behind the ⭐, so no card covers a house; on a computer the whole island fits between the HUD and the dialogue. Drag to look around, pinch (or ctrl + scroll on a trackpad) to zoom, or use − / + / "Whole island" under the map and the `+` `-` `0` keys; tapping still walks, and walking out of view brings the camera back to you
18. **Voicemails and the post office** (built): Calls became **Voicemails you may need**, and the post office offers **Messages you may read**
19. **Room to breathe, the mailbox and the jar house** (built; waiting for the owner's check): a bigger island (34×20) where every house has a free tile all round and room for its sign; a mailbox with a count in front of the tower when letters have arrived, and Mailbox / Write tabs in the tower; voicemail chests on a shelf per category, with "Leave a voicemail" in a pop-up; and the **jar house**, a jar of notes to pick from, with your own private notes
20. **Owner's fixes after Phase 19** (built; waiting for the owner's check): the jar's note form moved into a pop-up; one "Leave a voicemail" button instead of two; the study's filters on one tidy line; sign-up without email confirmation, saying any name and any email will do. Listed in [docs/ISSUES-CHANGELOG.md](docs/ISSUES-CHANGELOG.md)
21. **Island theme: Garden or Forest** (built; waiting for the owner's check): a setting for the island's look. Forest makes it a wooden village in a forest valley: woods instead of sea, mountains to the north with a waterfall, moss and thatch roofs, dark pines, logs, teal water and fireflies, and gives every room moss, leaf paper and pine buttons. Saved to the account (`islandTheme`, migration `0008`) and remembered in the browser so it shows before the page loads


## Not built yet

- Voicemails: the owner's real categories (only "For any day" for now), and transcripts for people who can't listen right now. The Drive folder is read from Drive's public folder page, which Google could change; `npm run calls:check` shows when it stops working.
- Letter emails are sent to whatever address is on the letter. Only the account's own address is checked (by the confirmation link); another address isn't asked to confirm first.
