# 2026-12-10: Phase 11, The tower

**Time capsule** is now the tower. Letters sit on shelves by state. Drafts save on their own, and opening a letter breaks its seal and reminds you how that week felt when you wrote it. The island also got a sign over every building.

## Built

- **API** (`routes/letters.js`). Phase 6 had already done most of the plan's list, so it was checked rather than rebuilt:
  - sealing needs no email (`scheduleProblems` only asks for a body and a future date);
  - a letter past its date is `due` and returns its body;
  - `POST /letters/:id/open` records the first `opened_at`.

  New in this phase:
  - an unlocked letter (`due` or `sent`) now carries `writtenOn` and `writtenMood`, from `GET /letters/:id` and from `POST /:id/open`;
  - `writtenOn` is the day the letter was created, in the user's time zone;
  - `writtenMood` is the mood used most in the person's own entries (`entry_date`) and check-ins (`checkin_date`) from 3 days before that day to 3 days after. Ties go to the most recent. It is `null` if nothing was logged;
  - it is one query, joined on the user's own moods;
  - letters still waiting for their day carry neither field.
- **Helpers** (`features/letters/capsule.js`):
  - `WRITING_PROMPTS`: six paragraph starters;
  - `shelfOf` and `sortShelves`:
    - Ready to open: the one that has waited longest first;
    - Sealed: the one opening soonest first;
    - Opened: the most recently opened first;
    - Drafts: the newest first;
  - `opensLine`: "opens in 11 months";
  - `writtenLine`: "Written on Wednesday, June 10, 2026 · 6 months ago · you were feeling anxious that week";
  - `isHeavyMemory`;
  - `insertPrompt`: puts a prompt on its own paragraph at the caret and returns where the caret goes next.
- **Shelves** (`pages/LettersPage.jsx`, `styles/letters.css`):
  - Ready to open: a glowing envelope (the glow only animates with motion allowed) and an "Open it" tag.
  - "Write a new letter" with the existing presets.
  - Sealed: a wax seal, "opens in 11 months" and the date.
  - Opened.
  - Drafts: a small dashed tray of compact chips.
  - The companion already says "something in the tower is glowing" through `lettersReady` on `/home` (Phase 6/7), so that was left alone.
  - The big "Email delivery is not enabled yet" banner is gone. The email field is now "Email (optional)" with the hint "Letters open here in the tower on their day. Email copies come later."
- **Editor** (`pages/LetterEditorPage.jsx`):
  - **Drafts autosave** on the journal editor's pattern:
    - a 5-second timer;
    - version counters, so a save never marks newer typing as saved;
    - a save pill and "Save now";
    - Ctrl/Cmd+S;
    - a `keepalive` flush on `pagehide`;
    - the Phase 8 fix: the flush on leaving waits a tick and runs only if the editor is really gone.
  - A sealed letter opened for changes does **not** autosave. Half an edit must never be what opens on its day, so it saves only on "Seal it again".
  - Writing-prompt chips ("Stuck? Start a paragraph with") insert at the last caret position and put focus back in the letter.
  - The buttons now read "Seal the letter", "Unseal" (was "Cancel delivery") and "Make changes".
- **Opening a letter**:
  - A ready letter shows the glowing envelope and "Break the seal".
  - On opening, the wax seal splits in two and the paper unfolds from the top. Under reduced motion it simply appears.
  - Focus moves to the letter's title, and a live region says "The seal is broken. The letter is open."
  - The line above the letter is `writtenLine`.
  - If that week's mood was heavy, a soft note offers **Find support**, which opens the usual `SupportSheet`.
- **Island signs** (asked for during the phase; `islandMap.js` `PLACE_SIGNS`, `Island.jsx`, `island.css`):
  - Every building, and the garden, has a small wooden sign above it with its name and what's inside, e.g. "The study / Memory collection".
  - The signs are HTML over the canvas, so the text stays sharp at every zoom level. The font follows the map's scale.
  - Clicks pass through to the map. Screen readers skip the signs, because the place buttons under the map already say the same.

- **The island fits its frame** (`Island.jsx`):
  - Before, the map never drew below 2×, so on windows narrower than about 1200px the camera cut off the left side, where the garden is.
  - Frames that fit 2× or more still use whole-number zoom (2× to 4×), so the pixels stay crisp.
  - Narrower frames scale the island to fit across, down to 1.25×. Below that (phones), the camera follows you as before.
  - When the island fits across, it sits at the top of the frame and the frame grows enough to keep 170px for the companion's dialogue below it, so the dialogue no longer covers the garden.

## Fixed while checking

- **A prompt chip could be pressed twice by typing.** After clicking a chip, focus stayed on the chip until the next frame, so a space typed straight away pressed it again: the prompt appeared twice and a word was lost. Focus now goes back to the letter in the same commit (`useLayoutEffect`), and the caret position is remembered through `onSelect`.

## Checked by hand (headless Chromium against the running dev servers, with throwaway `@auth-test.invalid` accounts, deleted afterwards)

- **Shelves:** "Ready to open (1)", "Sealed (2)", "Opened (1)", "Drafts (2)". The sealed lines read "opens next week" and "opens in 11 months". `/home` reports `lettersReady: 1`.
- **Opening:** "Break the seal" splits the seal and unfolds the paper. The line reads "Written on Wednesday, June 10, 2026 · 6 months ago · you were feeling anxious that week". Focus lands on the letter's title, and the live region announces it. "Find support" shows and opens the sheet.
- **Autosave:**
  - the pill goes "Saves on its own as you write" → "Not saved yet" → "Saved just now";
  - typing and then leaving at once still saves the last words (the flush on leaving);
  - the prompt chip lands on a new paragraph.
- **Validation:** sealing with no date shows "Pick the day it should open". No email is needed.
- **Phone (375px):** no sideways scroll on the shelves, the draft editor or a ready letter.
- **Dark mode and reduced motion:** the shelves read clearly.
- **Island:** all five signs show on desktop and on a phone, with no sideways scroll.
- **Island fit at different window widths:**
  - 1000px: the whole island at 1.47×;
  - 800px: 1.58×;
  - 1280px and 1600px: 2×;
  - at all of those, the garden shows in full above the dialogue;
  - 375px: 1.25× with the camera following, and no sideways scroll.

## Tests

- `apps/api/test/letters.test.js`, 4 new tests (16 in the file):
  - the day it was written is in the user's own zone, not UTC: a letter written at 18:00 UTC is the next day in Jakarta, and mood days that fall in the week only when read in UTC are ignored;
  - the most-felt mood counts entries and check-ins together;
  - `null` when nothing was logged, and other people's days never count;
  - a letter still waiting carries no memory;
  - opened letters are listed with `openedAt` and no body.
- `apps/web/src/features/letters/capsule.test.js` (new, Vitest), 9 tests: shelves, sorting, the opens and written copy, heavy memories, and `insertPrompt`.
- `apps/web/src/features/island/islandMap.test.js`: one new test, that every place has exactly one sign and it sits over its own place.
- API 93/93. Web 54/54 when run inside `apps/web` (`npm test` or `npx vitest run`). `npm run build` passes.

## Notes

- Root `npm test` passes the API, but the web step (`npm run test -w apps/web`) fails before any test runs, with "Cannot read properties of undefined (reading 'config')". The committed code fails the same way, so this phase didn't cause it. Running Vitest from `apps/web` works.
- On desktop, two of the HUD cards ("Today's mood" and "Today's little quests") sit over the paint shed and the tower, so those two signs are hidden under the cards. That overlap was there before. Moving the HUD belongs with Phase 14 (the slimmer, island-themed menu), or can be done sooner if wanted.

## Not done yet

- Email copies of letters come in Phase 13.
- Phase 12, Settings: appearance, companion, support, your collection.
