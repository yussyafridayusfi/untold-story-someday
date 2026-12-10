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
| 9 | The garden: Memory garden calendar | **next** |
| 10 | The paint shed: My emotions | to do |
| 11 | The tower: Time capsule (letters) | to do |
| 12 | Settings: appearance, companion, support, your collection | to do |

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
  - Email delivery stays a TODO.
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
- **Commits:** don't commit unless asked. The owner commits.
