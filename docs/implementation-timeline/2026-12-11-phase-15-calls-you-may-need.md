# 2026-12-11: Phase 15, Calls you may need

A field of pixel treasure chests. Each holds a short recorded voice message, as if a kind stranger picked up the phone.

## Built

- **Menu:** ☎️ Calls you may need, between My little world and Settings, opening `/calls` (`pages/CallsPage.jsx`, `styles/calls.css`).
- **Where the recordings come from:**
  - This changed while building. The owner gives one shared Google Drive folder (`CALLS_DRIVE_FOLDER`, by default the `untold-audio-call` folder), and each answered chest plays a random recording from it.
  - A file named after a chest's key (for example `cant-sleep-2.mp3`) plays only from that chest. Other files can play from any chest.
  - Within one visit, a recording that was just played is skipped while there's another to choose (`pickRecording` in `features/calls/calls.js`).
  - The API reads the folder through Drive's public folder view, with no API key (`lib/drive.js` `listFolderAudio`). Only audio files count (mp3, m4a, aac, wav, ogg, opus, webm, flac).
  - The listing is cached for 10 minutes, or for 1 minute after a problem.
- **Making sure the link works:**
  - `npm run calls:check -w apps/api` fails unless the folder opens for anyone with the link and holds at least one recording. It then checks that each file opens.
  - `GET /api/calls` reports the folder as `ready`, `empty` or `unreachable`. When it isn't `ready`, the four ready-made chests say "Still being recorded" and don't open.
  - A person's own Drive link is checked with Drive before it's saved:
    - a file that won't open is turned away on the field ("That file won't open. Check the link, and that the file is shared as 'Anyone with the link'.");
    - if Drive doesn't answer, the response is 503.
- **API** (`routes/calls.js`, migration `0005_calls`):
  - two new tables:
    - `user_calls`: title up to 60 characters, caller up to 30, and the Drive file id only;
    - `call_openings`: primary key (user, key).
  - routes:
    - `GET /calls`;
    - `POST /calls` (at most 10, with the account row locked so two quick adds can't pass the limit);
    - `DELETE /calls/:id` (also forgets the opening);
    - `POST /calls/open` (a ready-made key, or `user:<id>`, which returns 404 when it belongs to someone else);
    - `POST /calls/reset`.
- **Content Security Policy:** media is allowed from Drive's download hosts, and frames from `drive.google.com`. Without this, production would block both players.
- **Export:** format 3 adds `calls` and `openedCalls`.
- **The chests:**
  - they are real buttons;
  - a closed chest shows its topic;
  - an open chest has its lid up with a warm glow, the caller's name, and "Play again";
  - your own calls carry a small "Yours" tag;
  - chests that aren't recorded yet use `aria-disabled`, so keyboard and screen-reader users can still reach them.
- **Opening:**
  - the lid lifts in three pixel steps and four sparkles rise;
  - there are no sparkles when celebrations are off;
  - under reduced motion the call screen opens straight away.
- **The call screen** (a modal `<dialog>`):
  - **Incoming:**
    - pixel silhouette with a soft pulse;
    - "{caller} is calling…";
    - "A recorded message";
    - **Answer** (focused) and **Not now**;
    - no ringtone, and no audio is requested before Answer.
  - **On the call:**
    - the caller and the title;
    - a status line (`role="status"`) with the timer;
    - a progress slider you can seek with arrow keys;
    - Pause/Play;
    - **End call**.
    - Answering records the opening.
  - **Fallback:** if our `<audio>` can't play the file, the call switches to Drive's own player, with "Playing through Google Drive" and the hint "If nothing plays, this recording can't be played here. Check it's shared as 'Anyone with the link'."
  - **When it finishes:** "The call has ended" and "Back to the chests".
- **Your own calls:**
  - fields: title, "Who is calling?" and the Drive link;
  - the link is checked as soon as you leave the field;
  - a list with a two-step Remove;
  - at 10 calls, the form gives way to a short note.
- **Reset treasures:** shown once any chest is open. It asks "Close all the chests again?", with focus on "Keep them open".
- **Guardrails:**
  - the intro says these are recordings, not a live line;
  - "Find support" is always visible;
  - there are no counters.

## Fixed while checking

- **The `opened_at` column:** the first migration named the column `created_at` (from the shared helper), so the migration was regenerated with `opened_at`.
- **Placeholder recordings:**
  - the first version kept a `src` per ready-made call, with placeholders;
  - after the owner's update ("only give the gdrive… random the audio… make sure the link not broken"), the recordings come from the folder instead.
- **The production build:** it picked up `VITE_API_URL` from `.env` and called port 4000 under the production CSP. The check build was redone with it unset, as the Deploy section says.

## Checked by hand (headless Chromium, production build on port 4100, throwaway accounts deleted afterwards)

- **The real folder:**
  - Drive opens the folder but it holds **no files yet**, so all four chests say "Still being recorded";
  - `calls:check` fails with "The folder opens, but has no recordings in it";
  - a made-up file link is turned away by the live Drive check;
  - a link that isn't a Drive link shows "Paste a Google Drive share link";
  - at 375 px nothing scrolls sideways.
- **A stand-in folder with one recording** (the server started with a fake folder):
  - **Keyboard:** Enter on a chest lifts the lid (1 chest lifting, 4 sparkles), then the call comes in with Answer focused.
  - **Answer:** our player failed on the fake file, as expected, and the call switched to Drive's player. The CSP allowed the frame.
  - **End call:** focus returned to the chest, which now stays open with "Play it again".
  - **Not now:** the chest stays closed.
  - **Reset treasures:** all the chests close.
  - **Adding your own call:** it appears as a new chest.
  - **Reduced motion:** the call screen opens immediately, with no lifting.
  - **Dark mode at 375 px:** the call card fits, with no sideways scroll.
- **Contrast (calculated):**

  | Pair | Ratio |
  |---|---|
  | Note text on an open chest, light | 6.0:1 |
  | Note text on an open chest, dark | 4.5:1 |
  | Answer, white on #2f6b2b | 6.4:1 |
  | End call, white on #b42318 | 6.6:1 |
  | "Yours" tag | 11.2:1 |
  | Chest edge on the dark page (non-text) | 3.1:1 |

- **Not checked:** real audio playback through Drive, because the folder has no recording to play yet.

## Tests

- **API** (`test/calls.test.js`, plus the export test): 122 tests pass. They cover:
  - Drive file and folder links;
  - the folder page parser (audio only, names unescaped);
  - an empty folder versus a broken link;
  - the single-file check (file, sign-in page, 404, 503, offline);
  - the cache times;
  - turning away broken links;
  - the limit of 10;
  - opening once per key;
  - reset;
  - deleting forgets the opening;
  - isolation between people;
  - 401s without a session.
  - The tests use stand-ins for Drive (`test/helpers.js`), so they never reach Google.
- **Web** (`features/calls/calls.test.js`): 78 tests pass. They cover:
  - the Drive link parser;
  - the playback fallback order;
  - random picking (chest-named files, shared files, a single file for every chest, skipping the last played, an empty folder);
  - the treasure field;
  - safe keys;
  - the timer format.
- **Build:** `npm run build` passes.

## Not done yet

- **Recordings:** the folder needs at least one audio file, shared as "Anyone with the link". Then run `npm run calls:check -w apps/api`.
- **Folder listing:** it reads Drive's public folder page, which Google could change; `calls:check` would show it. A Drive API key would be the sturdier way.
- **Subfolders** aren't read; files must sit directly in the folder.
- **Optional extras from the plan:** a phone booth on the island, and transcripts.
