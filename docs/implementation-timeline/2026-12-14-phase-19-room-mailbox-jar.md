# 2026-12-14: Phase 19, Room to breathe, the mailbox and the jar house

Every house on the island has space around it. Letters that have arrived show up in front of the tower. Voicemails sit on a shelf per category. A new house holds a jar of notes to pick from.

## Built

- **A bigger island** (`features/island/islandMap.js`):
  - 34×20 tiles (was 30×18). Home, the study and the post office stand in a row with gaps between them.
  - The jar house is south of the lane, and the river moved east.
  - Window glows and decorations are placed relative to their building (`{ at: 'home', dx, dy }`), so they follow it when the map changes.
  - With companion chatter off, every house now opens on arrival. Before, the phone booth and the post office didn't. The route map comes from `PLACE_STANDS`.
- **The mailbox:**
  - `GET /home` returns `mailbox: { ready, soon }`. `ready` is arrived and unopened; `soon` arrives within 7 days. Each entry is `{ id, subject, deliverAt }`, never the body.
  - On the island, a small mailbox with a count stands in front of the tower, and the tower's window glows. A faint mailbox with no number means a letter is coming soon. Tapping it walks to the tower.
  - Screen readers get the count on the tower's place button.
  - The tower (`pages/LettersPage.jsx`) has two tabs, **Mailbox** and **Write to future me**. They are a tablist with arrow, Home and End keys, and `#mailbox` / `#write` in the address select one.
  - The Mailbox tab gains an "Arriving soon" shelf, using `isArrivingSoon` in `capsule.js`.
- **Voicemail by category:**
  - `features/calls/categories.js` and `VOICEMAIL_CATEGORIES` in the API's `validators.js` hold one placeholder for now, `general` "For any day".
  - A `category` column on `user_calls` (default `general`). `POST /calls` accepts it, and an unknown value is a 400.
  - The page shows a shelf of chests per category. **Leave a voicemail** opens a `<dialog>` with the existing form plus a Category select; it's a bottom sheet on phones.
  - Wording: "A voicemail from {caller}", Listen, Stop, "That's the whole message", "Close all the chests".
- **The jar house:**
  - New `jar_notes` table (migration `0007_voicemail_jar`). Shared notes have no owner and a unique `key`; private notes have an owner.
  - 16 shared notes live in `apps/api/src/db/jarNotes.js`, starting with "You're not late. You're living a different timeline." `seedJarNotes` upserts them by key when the API starts.
  - `routes/jar.js` provides `GET /jar`, `GET /jar/pick?avoid=`, `POST /jar` (up to 50 of your own) and `DELETE /jar/:id` (your own only). The export moved to format 4 and includes your own notes and your voicemails' categories.
  - `pages/JarPage.jsx` has a pixel jar and **Pick one**. A hand reaches in, lifts a note, and the note unfolds with "Source: …". Then you can "Pick another" or "Put it back".
  - Under reduced motion the note just appears. Focus moves to the note, and a live region announces it.
  - "Add a note of your own" lists your notes, and you can take them out again.
- **Screenshots:** `scripts/screenshots.mjs` adds `jar.png`, and the letter editor shot opens the Write tab first. All images were retaken.

## Tests

- **API:** 147 pass. New: `jar.test.js` and `mailbox.test.js`, plus category tests in `calls.test.js`.
- **Web:** 96 pass. New tests:
  - spacing and sign room around every house;
  - the mailbox tile;
  - the tower glow;
  - `isArrivingSoon`;
  - voicemail shelves;
  - `notesShown`.
- `npm run build` passes.
- Checked in the browser on the owner's running servers with the `readme_demo` account:
  - the island;
  - the tower tabs;
  - the voicemail page and its pop-up on desktop and phone;
  - each step of the jar animation.

## Not done yet

- The real voicemail categories: the owner will send them. Add them to both `VOICEMAIL_CATEGORIES` lists. Chests in a category nobody uses stay hidden.
- Migration `0007` is applied on the local database only. Run `npm run db:migrate` on deploy.
