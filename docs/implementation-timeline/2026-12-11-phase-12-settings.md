# 2026-12-11: Phase 12, Settings

Settings now covers the whole island:
- how the app looks;
- who keeps you company, and what they do on the island;
- someone to reach when things feel heavy;
- the collection of things you've found.

## Built

- **API:** no route changes were needed. `PATCH /settings` already accepted every field, with validation (Phase 6). This phase only added tests.
- **Accent colours** (`styles/index.css`):
  - The `accent` setting was saved, and `AuthGates` already set `data-accent` on `<html>`, but no CSS read it, so picking a colour did nothing.
  - There are now palettes for lavender, peach, sky and rose, in light, dark, and "match this device" when that is dark. Sage stays the default.
  - Each accent keeps at least the contrast sage has, checked by calculation:
    - in light mode, button text on the accent is 5.9 to 6.5:1, and the accent against the page is 5.5 to 6.0:1;
    - in dark mode, both are 8.4 to 10:1.
- **Settings page** (`pages/SettingsPage.jsx`, `styles/settings.css`):
  - **Appearance:**
    - The theme picker as before.
    - An **accent picker**: five pill radios, each with a dot in that colour.
    - A live preview showing the islander in the matching shirt, a button and a highlight.
    - Both pickers apply at once through a new `useSetSetting` (it replaces `useSetTheme`), which shows the change straight away and goes back if saving fails.
  - **Your companion:**
    - Cat, fox or house spirit as radio cards with their sprites. They stack on phones.
    - A name field, saved with "Save companion" ("Biscuit is happy to stay.").
    - Three switches (`role="switch"` checkboxes) that save at once: "Greet me when I arrive", "Show today's little quests" and "Celebrate with me".
  - **Support** (`#support`):
    - "Someone you trust (optional)", shown by `SupportSheet`.
    - Saving it empty removes it. The button then reads "Remove contact".
    - The sheet's "Settings" link (`/settings#support`) now scrolls to this section and focuses its heading.
  - **Your collection** (`#collection`):
    - Every achievement from `GET /progress`, as a badge.
    - Earned badges show their icon on an accent circle, what they gave the island (e.g. "A lamp now glows in your window.") and "Found Fri, Dec 11, 2026" (in the user's time zone).
    - Badges not found yet are soft dashed outlines with a faded icon and an inviting hint ("Write on seven different days, whenever they come."). They have no locks, counts or percentages.
    - Screen readers hear "In your collection." or "Still to find."
  - The "Send letters to" hint now says it's optional, and that letters always open in the tower too.
- **Helpers** (`features/progress/achievements.js`):
  - `COLLECTION`: an icon and a hint for each achievement;
  - `collectionBadges()`: turns `/progress` achievements into badges, in the API's order, and skips keys it has no words for.

## Fixed while checking

- **The accent colour never showed** (see above).
- **On phones, the collection was one long column**: the grid now fits two badges per row.

## Checked by hand (headless Chromium, throwaway `@auth-test.invalid` accounts, deleted afterwards)

The API dev server on port 4000 wasn't running, so the check used a separate API on port 4100 and a separate Vite on port 5180, both stopped afterwards. The servers on 4000 and 5173 weren't touched.

- **Accent:** picking Sky changes `--accent` from `#3e6b5c` to `#2c6390` at once, and it is saved. In dark mode it is `#93c3e6`.
- **Quests switch:** turning it off saves `questsEnabled: false`, and the island no longer shows the quests card.
- **Companion:**
  - picking the fox and naming it "Biscuit" saves, and shows "Biscuit is happy to stay.";
  - an empty name shows "Give your companion a name".
- **Support:** saving shows "Saved. It will be there when you need it." Opening `/settings#support`, both on a fresh load and through in-app navigation, scrolls the section to the top and focuses its "Support" heading.
- **Collection:** 11 badges. After a check-in and a memory, "First hello" and "First memory" are earned.
- **Phone (375px):** no sideways scroll.
- **Dark mode:** checked, and everything reads clearly.

## Tests

- `apps/api/test/progress.test.js`, 3 new tests:
  - the island switches turn off;
  - the support contact clears to `null` when sent blank or `null`, and more than 200 characters is a 400;
  - an unknown accent or an empty companion name is a 400;
  - a change only affects your own settings;
  - "your collection": a new account sees all 11 achievements unearned, each with a decoration, and a check-in earns `first_checkin` (`window_lamp`) with `earnedAt`.
- `apps/web/src/features/progress/achievements.test.js` (new, Vitest), 3 tests:
  - every API achievement has words and an icon;
  - hints never mention locks, percentages or streaks;
  - `collectionBadges`.
- Results: API 96/96, web 57/57 (run from `apps/web`), and `npm run build` passes.

## Not done yet

- Phase 13: letters by email, and free deployment.
- Root `npm test` still fails on the web step before any test runs (see the Phase 11 notes). Running it from `apps/web` works.
