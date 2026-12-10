# 2026-12-10: Phase 6, Story-house foundation

The groundwork for "My Little World", where the journal becomes a cozy pixel island with a companion. This phase covers the data, the rules for quests and achievements, and the assets. The island screen itself is phase 7.

## Built

- **Migration `0002_story_house`:**
  - New tables:
    - `mood_checkins`: a quick "how are you" without writing an entry. It's dated on the user's own day and holds intensity, energy and an optional note.
    - `quest_completions`: one row per quest done on a day. Unfinished quests leave nothing behind.
    - `achievements`: earned once and never taken away. `seen_at` records whether the celebration was shown.
  - New columns:
    - `journal_entries.prompt_key` and `letters.opened_at`.
    - On `settings`: `accent`, `companion_kind`, `companion_name`, `quests_enabled`, `celebrations_enabled`, `companion_chatter` and `support_contact`.
- **Progress service** (`apps/api/src/lib/progress.js`):
  - `recordProgress` runs inside the transaction of whatever earned it, so data and progress never disagree. That covers entry create/update, check-in, mood create, letter schedule and letter open.
  - The 11 achievements live in one list, `ACHIEVEMENTS`. Each one names the island decoration it unlocks.
- **New routes:**
  - `/checkins` (GET, POST, DELETE);
  - `/progress`, plus `POST /progress/achievements/seen`;
  - `/home`, the island's whole story context in one call.
- **Quests:**
  - `check_mood` is done by a check-in, or by an entry that has a mood.
  - `write_memory` is done by creating an entry.
  - `reflect` is done by an entry that started from a prompt.
- **Letters:**
  - Scheduling no longer needs an email.
  - `POST /letters/:id/open` records the first opening once the day has come.
- **Settings:** accept the companion and personal fields. The settings columns sent to the client now live in one place (`publicSettingsColumns` in `seed.js`), shared by `/auth/me` and `/settings`.
- **Export:** moves to `format: 2`, adding check-ins, quests, achievements and `openedAt`.
- **Pixel art:** Kenney's *Tiny Town* (CC0) tile sheet is in `apps/web/public/assets/pixel/`, with its license file.
- **Tests:**
  - New file `apps/api/test/progress.test.js` with 12 tests covering check-ins, quests on the user's own day, achievements awarded once, "first week" counting different days rather than days in a row, the quiet backfill, the home story, the time-capsule unlock, the new settings and user isolation.
  - Letter and account tests were updated for the optional email and export format 2.
  - 73 of 73 pass.

## Decided

- **No streaks, no levels.** The HUD will show the year's progress ("Day 344 / 365"), which is a calendar, not a score. Chapters count the days you have written or checked in, and never reset.
- **Backfill is silent.** Progress made before achievements existed is awarded as already seen, so long-time users aren't flooded with celebrations. Every live event awards inside its own transaction, so anything still missing on `GET /progress` must predate this phase.
- **Achievements stay once earned,** even if the entries behind them are later deleted.
- **A check-in is always dated today** in the user's time zone. The client can't put one in the past.
- **Water, bridges, the player and the companions are drawn in code.** The tile pack has none of them, and they're drawn in the same 16×16 style.

## Not done yet

- The island screen, the dialogue engine, the welcome story and celebrations are phase 7. A first draft is already in `apps/web/src/features/island/`, `features/companion/`, `pages/DashboardPage.jsx`, `pages/WelcomePage.jsx` and `styles/island.css`, and the web build passes. It hasn't been checked in the browser yet.
- The `achievements.earned_at` field is stored in a column named `created_at`, from the shared helper. It is harmless, but could be renamed in a later migration.
