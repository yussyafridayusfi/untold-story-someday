# 2026-12-11: Phase 14, A slimmer, island-themed menu

The menu is now a small signpost in the island's own colours. It lists only the island and Settings: everything else lives in the island's buildings.

## Built

- **Menu items** (`components/AppLayout.jsx` `NAV_ITEMS`): 🏡 My little world and ⚙️ Settings.
  - Memory collection, Memory garden, My emotions and Time capsule left the menu. Their routes are unchanged.
  - ☎️ Calls you may need comes with Phase 15.
- **"← Back to my little world"**:
  - added once in `AppLayout`, on every route except `/`;
  - it sits above the page's own header, after the idle warning and the email reminder;
  - it looks like a small sign: cream paper, a wood edge and the pixel font.
- **Signpost look** (`styles/index.css`, app shell):
  - The sidebar is a parchment panel: cream paper, dark ink text, and a wooden right edge with a darker shadow line.
  - The wordmark is the signpost's top plank: wood with cream pixel letters, on a little post.
  - Menu labels use the pixel font. Body text (name, username, Sign out) stays in Figtree.
  - The page you're on gets a small pixel arrow (an inline SVG drawn with `crispEdges`), a darker paper fill and a wood border.
  - The dashed line above the account part is wood-coloured.
  - Focus rings on the paper are drawn in ink, because the dark-mode accent is too pale against cream.
  - Phone:
    - the top bar uses the same paper, with a wood bottom edge and a pixel wordmark;
    - the drawer is the same sidebar, so it gets the same look.
- **Pixel font:** Pixelify Sans (`@fontsource/pixelify-sans`, OFL-1.1), weights 500 and 600.
  - It's self-hosted like Figtree, so there are no third-party font requests.
  - It's available as `--font-pixel`, which falls back to Figtree.
- **Palette:** the island's `--panel`, `--ink`… tokens moved from `island.css` to `index.css`, since the shell uses them now.
  - New `--paper` / `--paper-2` are the menu's paper. Dark mode dims them a little (`#eadbbd` / `#dcc7a0`) so the menu doesn't glare next to a dark page.
  - Text on the paper is always ink in both themes, as on the island's panels.
- **The study** (`features/companion/script.js`): with the companion's chatter on, walking to the study offered only "Go in and write", which opens the editor. Now that the menu no longer lists Memory collection, the study also offers **"Look through my memories"**, which goes to `/journal`.

## Contrast (calculated)

| Pair | Ratio |
| --- | --- |
| Ink on paper / darker paper (light mode) | 12.3 / 10.9:1 |
| Ink on paper / darker paper (dark mode) | 9.9 / 8.2:1 |
| Soft ink (menu labels) on paper, light / dark mode | 6.8 / 5.5:1 |
| Cream on wood (signpost plank) | 5.3:1 |
| Pixel arrow on the active item's paper, light / dark mode | 4.7 / 3.5:1 (non-text, needs 3:1) |
| Wood edge against the page, light / dark mode | 5.4 / 3.1:1 |

## Links to the removed items

I searched the code for `/journal`, `/calendar`, `/moods` and `/letters`. None of the four pages was reachable only from the menu:

- **Place buttons under the map** walk you to each building:
  - with chatter on, the companion offers the way in ("Look through my memories", "Walk through the garden", "Go in", "Climb the tower");
  - with chatter off, arriving goes straight in.
- **The island page** also has "See all" (Recent memories → `/journal`), and the companion's "Let's go see!" when a letter is ready.
- **Between pages:** the garden's day card links to "See letters", and the editors keep their own back links ("Back to memories", "Time capsule").

## Checked by hand (headless Chromium)

The dev servers on 4000 and 5173 weren't running, and weren't touched. I used a production build on port 4100 with a throwaway `@auth-test.invalid` account, deleted afterwards.

- **Menu:** exactly two links, "My little world" and "Settings".
  - Pixelify Sans loads, and the menu labels use it.
  - On Settings, the arrow shows on Settings only.
- **Back link:**
  - none on the island;
  - on `/journal`, `/calendar`, `/moods`, `/letters`, `/settings` and `/journal/new` it shows, and comes before the page's `h1`;
  - clicking it goes to `/`.
- **From the island:** the study's place button, then "Look through my memories", opens `/journal`.
- **Dark mode:** the dimmed paper sits well next to the dark page, and the back sign reads clearly.
- **Phone (375 px):**
  - the paper top bar and drawer match the desktop menu;
  - there is no sideways scroll;
  - Escape closes the drawer and returns focus to the menu button.

## Tests

- `features/companion/script.test.js`: new test "offers a way into every page from its building":
  - study → `/journal`, with writing still the first choice;
  - garden → `/calendar`;
  - paint shed → `/moods`;
  - tower → `/letters`.
- Results:
  - Web: 63/63, run from `apps/web`.
  - `npm run build` passes.
  - The API didn't change.

## Not done yet

- Phase 15: "Calls you may need". It adds its ☎️ item to the menu.
- On desktop, the HUD cards still cover the paint shed's and the tower's signs (noted in Phase 11). This phase only changed the menu, not the HUD.
- Root `npm test` still fails at the web step (see the Phase 11 notes). Running the web tests from `apps/web` works.
