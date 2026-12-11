# untold story, someday

A private, multi-user journal: daily entries tagged with a mood, a calendar of how your days felt, and letters to your future self.

Monorepo:

```
untold-story-someday/
├─ apps/
│  ├─ api/                    Express (ES modules) + Drizzle + Postgres
│  │  ├─ drizzle/             generated SQL migrations (drizzle-kit)
│  │  ├─ drizzle.config.js
│  │  └─ src/
│  │     ├─ index.js          server start + graceful shutdown
│  │     ├─ app.js            helmet, CORS, JSON, cookies, routes
│  │     ├─ config.js         env validation (Zod)
│  │     ├─ db/               schema.js, pool, signup seed (default moods)
│  │     ├─ lib/              session (JWT cookie), password (bcrypt), validators
│  │     ├─ middleware/       requireAuth, validate, rate limits, error handler
│  │     └─ routes/           auth.js
│  └─ web/                    React + Vite + React Router + TanStack Query
│     └─ src/
│        ├─ features/auth/    hooks, password rules, idle sign-out
│        ├─ components/       app shell + sidebar, auth gates, form parts
│        ├─ pages/
│        └─ styles/index.css  design tokens (light + dark)
├─ scripts/backup.sh          pg_dump to backups/<db>_<date>.dump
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

Open <http://localhost:5173> and create an account. Check the API with <http://localhost:4000/health>: it returns `{ "ok": true }` when the database is reachable.

### Troubleshooting

- **`Invalid environment configuration`** when the API starts: a required variable in `.env` is missing or invalid. The message names it (usually `JWT_SECRET`, which needs at least 32 characters).
- **`password authentication failed for user "postgres"`**: the password in `DATABASE_URL` doesn't match your local Postgres. If the password contains `@`, `:`, `/` or `#`, URL-encode it in `DATABASE_URL`.
- **`database "untold" does not exist`**: run the `CREATE DATABASE` command from step 3.
- **`ECONNREFUSED ...:5432`**: Postgres isn't running. On Windows, start the `postgresql-x64-<version>` service from Services.
- **Requests fail with CORS errors in the browser**: `WEB_ORIGIN` must match the URL the web app runs on (default `http://localhost:5173`), and `VITE_API_URL` must point at the API. Restart `npm run dev` after editing `.env`.
- **`npm run backup`** needs bash (Git Bash on Windows) and, for a local database, `pg_dump` on your `PATH`.

### Database scripts

| Command | What it does |
| --- | --- |
| `npm run db:migrate` | Apply pending migrations in `apps/api/drizzle/` |
| `npm run db:generate` | After editing `schema.js`: write a new migration (run `npx drizzle-kit generate --name=<name>` inside `apps/api` to name it) |
| `npm run db:studio` | Browse the database in Drizzle Studio |
| `npm test` | API integration tests (`apps/api/test/`), then the web unit tests. The API tests use the database in `DATABASE_URL`, create accounts under `@auth-test.invalid` and delete them afterwards. The web tests (Vitest, `apps/web/src/**/*.test.js`) cover the companion's dialogue rules and the island map, and need no server |
| `npm run backup` | `bash scripts/backup.sh`: dump to `backups/` (see the script header for options and restore) |

## Accounts and sessions

- **Sign up** creates the user, their settings row and 12 default moods in one transaction. The browser's time zone becomes the default for the calendar.
- **Usernames** are 3 to 20 lowercase letters, numbers, dots or underscores, unique, and can be changed in Settings. People sign in with their username **or** their email in one box (anything with an @ is treated as an email). After a sign-out, the sign-in page fills in the last username used on that browser (only the username is kept; never the password). Accounts made before usernames existed got one from their email (`new@mail.com` → `new`, with `_2` and so on when two clash).
- **Email confirmation:** sign-up emails a link (`/verify-email?token=…`, valid 48 hours, works once). The account can be used straight away; until the link is opened, the app shows a reminder with **Send it again**. Only a SHA-256 hash of the token is stored. Accounts made before this existed count as confirmed.
- **Sending email:** set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE` and `MAIL_FROM` for any SMTP provider, and `APP_URL` for where links point. With `SMTP_HOST` empty (the default), nothing is sent: in development the API prints each email, link included, in its terminal. Production refuses to start without `SMTP_HOST`.
- **Passwords** need at least 10 characters with a lowercase letter, an uppercase letter, a number and a symbol (max 72 bytes, bcrypt's limit). They're hashed with bcrypt (cost 12). The sign-up form shows the rules as a live checklist, and the API enforces the same rules.
- **Sessions** are a JWT in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in production) and expire after **5 minutes of inactivity** (`SESSION_MINUTES`). Every API call slides the expiry forward. The web app warns you in the last minute ("Stay signed in"), then signs you out and says why. Whatever the activity, a session ends **12 hours after sign-in** (`SESSION_MAX_HOURS`), so a stolen cookie can't be kept alive forever.
- **Changing your password** (Settings) needs the current one, keeps you signed in on that browser, and signs out every other browser: the token carries the account's `session_version`, which the change bumps, and every authenticated request checks it.
- `/auth` routes are rate-limited: 10 failed sign-ins per 15 minutes, 10 failed password changes per 15 minutes, 10 sign-ups per hour, 5 confirmation-email resends per 15 minutes, 300 requests per 15 minutes overall (per IP). Behind a reverse proxy, set `TRUST_PROXY` so limits see real client IPs.

## API

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/auth/register` | `{ email, username, password, displayName, timezone? }` → 201 `{ user, settings, session }` + cookie, and emails a confirmation link. A taken username is a 409 on `username` |
| POST | `/auth/login` | `{ login, password }` (username or email) → `{ user, settings, session }` + cookie |
| POST | `/auth/verify-email` | `{ token }` from the emailed link → `{ verified: true }`; 400 when unknown, used or expired. No sign-in needed |
| POST | `/auth/verify-email/resend` | 204 and a new link (the old one stops working); 409 when already confirmed |
| POST | `/auth/logout` | 204, clears the cookie |
| GET | `/auth/me` | current user, or 401 |
| POST | `/auth/password` | `{ currentPassword, newPassword }` → 204 + a new cookie; other sessions end. A wrong current password is a 400 on `currentPassword` |
| GET | `/settings` | `{ user, settings }` |
| PATCH | `/settings` | any of `{ displayName, username, timezone, defaultLetterEmail, theme, accent, companionKind, companionName, questsEnabled, celebrationsEnabled, companionChatter, supportContact }`; an empty `defaultLetterEmail` clears it, and an empty or blank `supportContact` is stored as `null`; a taken `username` is a 409 → `{ user, settings }` |
| GET | `/export` | everything you own as one JSON download (`format: 2`): account, settings, moods, entries with mood and tags, letters in full, check-ins, quests and achievements. No password hash |
| GET | `/checkins` | `?from&to` → `{ items }`, newest first |
| POST | `/checkins` | `{ moodId?, intensity?, energyLevel?, note? }` → 201 `{ checkin, earned }`; a mood, your own words (note, up to 280 characters), or both; dated on your own today; completes the `check_mood` quest. Words alone don't change today's mood on the island |
| DELETE | `/checkins/:id` | 204 |
| GET | `/progress` | `{ quests, achievements, decorations, totals }`; achievements earned before this existed are added quietly (already seen) |
| POST | `/progress/achievements/seen` | `{ keys }` → 204, after the celebration was shown |
| GET | `/home` | the island in one call: day of year, chapter and its title, days since the last visit, today's mood, quests, 14-day mood journey, 4 recent memories, letters ready to open, unseen achievements, decorations |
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
| PATCH | `/letters/:id` | same fields; a draft any time, a scheduled letter only until 24 hours before `deliverAt` (409 after); never once sent |
| POST | `/letters/:id/schedule` | seals a draft; needs a body and a future `deliverAt` (the email is optional) |
| POST | `/letters/:id/open` | once its day has come: records the first `openedAt` and returns the letter, with `writtenOn` and `writtenMood`; 409 before then |
| POST | `/letters/:id/cancel` | a scheduled letter goes back to a draft |
| DELETE | `/letters/:id` | 204; anything except a letter being sent |

Tags are stored lowercased without a leading `#` (at most 10 per entry, 30 characters each). An archived mood stays on entries that already have it but can't be newly picked. Search (`q`) matches title or text, case-insensitive, with `%` and `_` taken literally.

A letter's `phase` is one of `draft`, `scheduled` (still editable), `sealed` (inside the last 24 hours; body hidden), `due` (the date has passed, so it opens in the app, read-only), `sending`, `sent` or `failed`. `deliverAt` is an ISO time with an offset; the web app reads and writes it in the time zone from the user's settings.

Errors are JSON: `{ error }`, plus `issues: [{ path, message }]` for validation failures (400).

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
13. **Letters by email, and free deployment** (next)


## Not built yet

- **Email delivery for letters.** Letters get a `deliver_at` and a `status`, but no worker or scheduler sends them. TODO: a worker that picks `status = 'scheduled' AND deliver_at <= now()` (indexed by `letters_status_deliver_at_idx`), marks it `sending`, sends, then `sent` or `failed` with `attempts` and `last_error`.
