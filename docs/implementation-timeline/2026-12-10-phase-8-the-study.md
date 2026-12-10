# 2026-12-10: Phase 8, The study

The journal is now the **Memory collection**: a scrapbook, and an editor that picks up where the companion left off. This phase is web only; the API already accepted `promptKey` on entries (phase 6).

## Built

- **Memory collection** (`pages/JournalPage.jsx`):
  - Memories as polaroid-style cards in a grid. Each card is tilted slightly and has a strip of tape in its mood's colour. Tags show as round stickers.
  - Cards straighten on hover or focus. Under reduced motion they don't tilt or move.
  - Moods are emoji chips above the filters ("All" plus each active mood) instead of a dropdown. The search, tag and date filters stay, and they still live in the URL.
  - Gentler wording: "3 memories kept safe", "Write a memory", "Just a feeling, no words" on a card with no text.
- **Editor** (`pages/EntryEditorPage.jsx`):
  - **Question card** (`features/entries/PromptCard.jsx`): a pinned note with a question, plus **Show another** (never the same one twice in a row) and **Write freely**, which drops it. With no question there's a small "Need a nudge?" link. The question's key is saved on the memory, which completes the "Reflect on today" quest.
  - **Moods** as an emoji grid; **energy** as a five-cell battery (`EnergyBattery.jsx`) with words ("Low", "Good", "Fully charged") and "Not set".
  - **Save pill:** "Saves on its own as you write", "Not saved yet", "Saving…", "Saved just now" (later "Saved at 4:01 PM"), "Couldn't save (…), will retry". The autosave itself is unchanged.
  - "What's on your mind today?" as the writing label; the title is "Name this memory".
- **From the companion:** the island's "write" choices open `/journal/new?prompt=<key>&mood=<id>`, and words typed in "In my own words…" arrive in router state (never in the URL). The editor starts with that question, mood and text. Text brought over counts as unsaved, so it's saved within a few seconds without retyping.
- **First save:** the companion's note slides in at the corner: "Mochi: I'll keep this safe. Memory collected · 4 in your collection" (`components/KeepsakeNote.jsx`). It closes on its own after 9 seconds. With celebrations off it doesn't show; with companion chatter off it shows only the count.

## Fixed while checking in the browser

- **Battery hover hid a filled cell:** the hover colour outranked the "filled" colour on the cell under the mouse. Hover now only tints empty cells.
- **Carried-over words skipped the normal save:** in development React mounts a page twice, and the editor's "leaving the page" flush ran on the first fake unmount. With words already in the box, that flush saved the memory, so the address stayed `/journal/new` and the companion's note never showed. The flush now waits a tick and runs only if the editor is really gone.
- **Narrow filters:** "To" sat alone on its row; Tag now takes the full row with From and To side by side.

## Checked by hand (browser pane, desktop and phone 375×812)

- `/journal/new?prompt=small_good_thing&mood=<Calm>`: the question and Calm are preset; typing saves, the address becomes `/journal/<id>`, the note shows "1 in your collection", and the entry has `promptKey: small_good_thing` with all three quests done.
- The island's own-words path: Let me check in → In my own words… → Just keep my words → Keep writing opens the editor with the text and a question, and it saves on its own.
- Battery level 4 shows four filled cells and "Good".
- Mood chips filter the list (`?moodId=`), and the empty result offers "Clear filters".
- Phone: list, filters, question card and editor fit with no sideways scroll.

## Tests

- `features/entries/prompts.test.js` (new, Vitest): keys are unique and match the API's pattern, the heavy and light groups only name real prompts, "Show another" never repeats, and a one-item list still returns something. Web tests: 25/25.
- `npm run build` passes.

## Not done yet

- Phase 9, the garden: the calendar as the Memory garden.
