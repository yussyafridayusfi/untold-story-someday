# 2026-12-10: Phase 10, The paint shed

**My emotions** is now the paint shed. Each mood is a card that shows how often it was felt lately, and adding or editing a mood happens in a side sheet.

## Built

- **API** (`routes/moods.js`): `GET /moods` is one SQL query now. Each mood carries:
  - `entryCount`: unchanged, every entry that uses the mood.
  - `last30Count`: how many entries and check-ins used it over today and the 29 days before. "Today" is the user's own day in their time zone (`userTodaySql`). Entries count by `entry_date` and check-ins by `checkin_date`.
  - `lastUsedAt`: the last day (`YYYY-MM-DD`) an entry or check-in used it, or `null`. Entries dated in the future don't count as felt yet. It's a day rather than a timestamp, because entries are dated by day.
  - `POST /moods` returns the same fields, starting at 0 / `null`.
- **Helpers** (`features/moods/palette.js`):
  - The curated emoji (36) and soft swatches: Sage, Mint, Sky, Lavender, Lilac, Rose, Peach, Apricot, Butter, Sand, Clay, Stone.
  - `validateMood`, moved here from the page.
  - The copy: `feltLine` ("Felt 9 times this past month") and `lastFeltLine` ("Last felt today / yesterday / 3 days ago / on 4 Nov 2026").
  - `usageShare`, for the bar width.
  - `moveId`, for reordering.
- **Cards** (`pages/MoodsPage.jsx`, `styles/moods.css`):
  - The emoji on a circle tinted with the mood's colour, the name, and a "starter" tag for default moods.
  - "Felt 9 times this past month", with a bar in the mood's colour. The bar is scaled to the most-felt mood, so that one fills its bar, and any felt mood shows at least a sliver.
  - "Last felt 3 days ago". A mood never felt just says "Not felt yet", once.
  - Reorder with **↑/↓** (the keyboard and touch path) or **native drag**, using the ⠿ handle or the whole card. A line shows where the card will land. Each move is announced in an `aria-live` region ("Calm moved to position 1 of 12.").
  - Archive and Restore work as before. Archived moods are in a closed "Archived (n)" section.
- **Side sheet** (`features/moods/MoodSheet.jsx`):
  - A native `<dialog>` on the right. On phones it rises from the bottom and covers 92% of the screen.
  - "Mix a new mood" or "Repaint Calm".
  - A live preview: the badge and the `MoodChip` update as you type and pick.
  - The emoji grid and swatches are real radio inputs with visible focus. The swatches have names for screen readers.
  - "Or type your own" accepts any single emoji. "Custom colour" opens the native colour picker and shows the hex code.
  - Esc or Cancel closes the sheet, and focus returns to the button that opened it. Errors from the API (such as a duplicate name, 409) show inside the sheet.
- **Moved:** the old mood rules left `journal.css` for the new `moods.css`. The page title is now "My emotions", to match the nav.

## Fixed while checking

- **Focus went to the wrong place when the sheet opened.** React's `autoFocus` ran before `showModal()`, so focus landed on the sheet's scroll area and typing went nowhere. The name field is now focused right after `showModal()`.
- **Repeated copy:** a mood never felt showed both "Not felt this past month" and "Not felt yet". It now shows only "Not felt yet".
- **A misleading placeholder:** the 🙂 placeholder in "Or type your own" looked like a real value, so it was removed.

## Checked by hand (headless Chromium against the running dev servers, with a throwaway `@auth-test.invalid` account, deleted afterwards)

- **Usage:** Calm with 6 entries and a check-in reads "Felt 7 times this past month · Last felt today", with a full bar. Happy (3) shows a shorter bar and Sad (1) a sliver.
- **↑ button:** "Move Sad up" puts Sad first and announces "Sad moved to position 1 of 12."
- **Drag:** dragging Calm onto the first card puts it first.
- **Adding a mood:** the name field has focus when the sheet opens. Typing "Hopeful" and picking 🌈 and Lavender updates the preview; saving closes the sheet and adds the card at the end.
- **Editing:** Edit opens with the mood's values. Esc closes the sheet and focus goes back to "Edit Hopeful".
- **Validation:** saving with no name shows "Give it a name".
- **Phone (375px):** no sideways scroll, and the bottom sheet fits.
- **Dark mode:** the cards, bars and badges all read clearly.

## Tests

- `apps/api/test/moods.test.js` (new), 5 tests:
  - entries and check-ins counted together;
  - the window edges: today and 29 days ago count, 30 days ago doesn't;
  - a future-dated entry doesn't count as felt;
  - a words-only check-in counts for no mood;
  - a mood felt long ago has `lastUsedAt` but `last30Count` 0;
  - user isolation;
  - a new mood starts empty.
- `apps/web/src/features/moods/palette.test.js` (new, Vitest), 8 tests:
  - the emoji are single and unique;
  - the swatches are valid and unique;
  - `validateMood`;
  - the felt and last-felt copy;
  - the bar scaling;
  - `moveId`.
- `npm test`: API 89/89, web 44/44. `npm run build` passes.

## Notes

- The plan's copy said "Felt 9 times this month", but the count covers the last 30 days rather than the calendar month, so the cards say "this past month".
- Native drag and drop doesn't work with touch in most mobile browsers. On phones the ↑/↓ buttons are the way to reorder.

## Not done yet

- Phase 11, the tower: Time capsule (letters).
