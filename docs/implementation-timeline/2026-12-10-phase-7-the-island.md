# 2026-12-10: Phase 7, The island

The dashboard is now **My little world**, a small pixel island with a companion. The person walks around it, and each building opens a page. The companion asks how they are in a scripted, game-style conversation. Everything runs on the phase 6 API; this phase added no API changes.

## Built

- **The island** (`apps/web/src/features/island/`):
  - **Map:** a 30×18 tile map drawn on one canvas from Kenney's Tiny Town sheet (CC0). Water, foam and the bridge are painted in code because the pack has none.
  - **Paths:** dirt with grass edges, built from the pack's 9-slice path tiles. Each side that doesn't continue as path gets the grass edge.
  - **Pixel scaling:** the map scales by a whole number (2× to 4×) so pixels stay crisp, and the camera follows the player.
  - **Ways to walk**, all using the same breadth-first path search:
    - tap or click a spot or a building;
    - arrow keys or WASD;
    - an on-screen D-pad on touch screens.
  - **Place buttons** under the map do the same without walking, for keyboard and screen-reader users.
  - **Buildings:**

    | Building | Page |
    |---|---|
    | Home | Today: talk with the companion |
    | The study | Memory collection |
    | The paint shed | My emotions |
    | The tower | Time capsule |
    | The garden | Memory garden |

  - **Decorations:** achievements add things to the island, such as a lamp glowing in the window, flowers in the garden beds, or a candle in the tower.
- **The companion** (`features/companion/`):
  - Chosen and named on the first visit: Mochi the cat, Biscuit the fox or Puff the spirit.
  - **Dialogue:** a scripted tree. "How are you?" offers four families ("I'm good!", "A bit tired…", "It's complicated…", "Not good today…"), then the person's own moods, then a strength (♥, ♥♥♥, ♥♥♥♥♥). The answer is saved as a check-in.
  - **After a check-in:** writing is offered with a prompt that suits the mood. Heavy moods always offer **Find support**, which opens the support sheet.
  - **Text:** typewriter text that can be skipped, choices as real buttons, and an `aria-live` region.
  - **Variety:** lines vary and don't repeat back to back.
- **HUD:**
  - the name, "Day 344 / 365" and the memories written this year;
  - today's mood as an emoji with hearts;
  - the date with a time-of-day icon, and the settings gear;
  - the optional quests ("No rush. These reset tomorrow."). On phones they fold behind a "⭐ 1/3" button.
- **Welcome** (`/welcome`): a three-line story over the island, then the companion pick. **Skip** is always visible and picks Mochi.
- **Celebrations:** confetti and a toast, plus the companion naming the island's new gift. On a heavy day the gift is still named, but there's no confetti and the reply is "Thank you, Mochi" rather than "Yay!".
- **Below the island:** a 14-day mood journey, where quiet days are just empty circles, and the latest memories as polaroids.
- **Web tests:** Vitest added to `apps/web`, and `npm test` at the root now runs it after the API tests. 16 tests:
  - every heavy branch offers support, and the others never do;
  - the mood lists and strengths;
  - the long-absence greeting never counts days;
  - celebrations stay quiet on heavy days;
  - every door can be reached with or without every decoration placed.

## Fixed while checking in the browser

- **Lamp glows were in the wrong place.** A CSS `scale` on the glow also multiplied its inline `translate`. The halo moved to a pseudo-element.
- **The dialogue never folded away after a talk ended.** `go()` always reopened the box, so it now takes a `quiet` option.
- **Tabbing onto a choice slid the whole scene sideways.** Focus scrolled the `overflow: hidden` frame. It now uses `overflow: clip`.
- **Phones:** the profile card squeezed into one word per line. It now drops the avatar and keeps each line whole. Opening the quests card no longer pushes the date off screen.
- **The mood list covered most of the map.** Lists longer than four choices now go two-up.

## Added after review

- **In my own words.** "How are you?" now has a fifth answer, "In my own words...". It opens a writing box in the dialogue, up to 280 characters; Ctrl+Enter sends. The companion can't read the words, so it never guesses at them. It thanks the person, then offers "Pick a feeling" (the words are saved with the mood and strength), "Just keep my words" (a check-in with no mood) or "Find support". After words alone, it offers to keep writing in the study. The words go to the editor in router state, never in the address bar; the editor will use them in phase 8.
- **API:** `POST /checkins` takes a mood, a note, or both. Sending neither is a 400 on `note`. A note-only check-in doesn't change today's mood or the mood journey. One new API test; 74 of 74 pass.
- **The dialogue lays itself out by its own width** (a container query), not the window's. With the sidebar open, the island is much narrower than the window, and the mood list used to squeeze the companion's line into one word per row. Long lists and the writing box now take their own row under the line.
- Web tests: 20 of 20 pass.

## Checked by hand (browser pane, desktop 1024×768 and phone 375×812)

- Register, the welcome story, picking a companion, and the island loads.
- Let's talk, then I'm good!, then Happy, then ♥♥♥: the check-in is saved, the hearts and the quest leaf update, then "First hello" plays with the window lamp.
- A second visit gets "Hi again! The kettle is still warm."
- Tap the study: the avatar walks the path, the camera follows, and the study line plays.
- Not good today…, then Angry, then ♥♥♥♥♥: a validating line with Find support, and the support sheet opens. The celebration afterwards has no confetti.
- Phone: D-pad, tap-to-walk, the quests dropdown and the folded "Talk to Mochi" button.
- Keyboard: Tab and Enter through the choices.

## Not done yet

- **The study's "Go in and write"** opens `/journal/new?prompt=…&mood=…`. The editor doesn't read those parameters yet; that's phase 8.
- **Per-page companion notes** (`CompanionNote`) on the other pages are left for each page's own phase.
- **Bundle size:** the web bundle is 727 kB, and Vite warns about it. Splitting routes with `import()` would fix it; it isn't urgent.
