# Phase 21: Island theme, Garden or Forest (2026-12-15)

**Asked for:** a theme setting with two choices, Garden and Forest. Choosing Forest should turn everything into a forest: the trees, the greens, all of it.

## What was built

### The setting
- **Database:** a new column `settings.island_theme` (enum `garden` | `forest`, default `garden`), in migration `0008_island_theme.sql`.
- **API:** `/auth/me` and `/settings` return `islandTheme`, and `PATCH /settings { islandTheme }` saves it. Anything other than `garden` or `forest` gets a 400.
- **Old columns:** `theme` (system/light/dark) and `accent` were never used by the web app. They stay as they were, so nothing changes meaning.

### Applying it
- **`features/settings/islandTheme.js`** sets `<html data-island="…">` and remembers the look in `localStorage` (`uss-island-theme`).
- **Startup:** `main.jsx` applies the remembered look before React renders, so Forest never flashes Garden, and the sign-in pages match. It can't be an inline script in `index.html`, because Helmet's security policy blocks inline scripts.
- **After sign-in:** `AppLayout` applies the saved setting whenever it changes. `WelcomePage`, which sits outside the layout, does the same.

### Settings: "Your island's look"
- Two radio cards. Each preview uses the island's own tiles: a round tree and a bush for Garden, two pines for Forest, plus a scrap of each look's paper.
- Picking a card saves at once through `useSetSetting`. That updates the account cache straight away, so the whole app changes before the server answers, and it rolls back if the save fails.

### Colours
- `:root[data-island='forest']` in `index.css` overrides only the palette tokens:
  - moss background `#c8d4ab`;
  - leaf paper `#f3f5e4` / `#e1e9c9`;
  - bark `#5b4a34`;
  - ink `#26301f` / `#4d5a3f`;
  - pine accent `#24563a`;
  - teal sea `#3f8c8a`.
- **New shared tokens:** `--paper-light`, `--field`, `--field-hover` and `--sign-*`. They replace the creams and woods that were hard-coded in `index.css`, `island.css`, `journal.css` (the keepsake card) and `jar.css` (the note). Garden keeps its values.
  - Exception: the keepsake card now uses the shared tokens, which were a shade off its old values. The difference can't be seen.
- **Artwork keeps its colours:** chests, wax seals, mood colours and the jar's glass.
- **Contrast (AA):**

  | Text | Background | Ratio |
  | --- | --- | --- |
  | ink-soft | panel-2 | 5.86 |
  | ink-soft | moss | 4.72 |
  | pine | moss | 5.46 |
  | paper | pine | 7.7 |
  | pine | leaf-soft | 6.57 |
  | sign ink | sign | 6.25 |
  | danger | paper | 6.33 |

  The first moss tried (`#b9c79a`) gave 4.11 for muted text, so it was lightened.

### The island
- `buildIsland(decorations, { theme })`. In Forest:
  - `FOREST_SWAP` turns round trees, bushes and orange pines into green pines;
  - `FOREST_EXTRA` adds 24 pines and saplings on tiles picked by a script. The tiles are open grass, away from paths, doors, the mailbox, decorations, the ring around each house and the sign boxes.
  - Wild flowers become mushrooms, and tufts are thicker. The earned flower beds and the rainbow mural stay flowers.
  - The result carries `theme`.
- **The canvas** paints teal water and lays a dark-green shade over grass and paths.
- **Fireflies:** eight drift over the map. They only move without reduced motion, and they're `aria-hidden`.

### Follow-up: a forest village, not only colours
The owner checked the first version and asked for more than colours: "like a forest, like mountains, the houses like a village in the forest". The pack has no mountains or cabin roofs, so those are made in code:
- **Woods instead of sea.** In Forest, the sea becomes `woods`: the pack's tree-cluster tile (19), repeated on a dark floor, makes a dense wood all round. `--island-surround` turns the frame and the welcome page dark green, so the clearing sits inside the forest.
- **Mountains.**
  - The top two rows become `mountain` (`MOUNTAIN_ROWS`). `drawMountains` paints one range a pixel column at a time from a list of peaks: rock lit on the left and shaded on the right, snow on the tall peaks, and a ragged line of pines at the foot.
  - The river keeps its two columns there and is drawn as a waterfall coming out of the range.
  - Woods and mountains can't be walked on.
- **A wooden village.**
  - `FOREST_SWAP` also maps the stone walls, doors and windows (76-79, 88-91) to their wooden twins (72-75, 84-87).
  - `forestSheetOf` makes a recoloured copy of the sheet once: slate roofs become moss and red roofs become thatch (the six roof colours are swapped exactly).
  - The pines and woods get deeper greens, because the pack fills them with the grass's own `#84c669` and they looked hollow on the forest floor.
- **Details:** three logs (tile 106) among the trees. Wild mushrooms are rarer (a third of the old flower spots), so they don't crowd the ground.
- **Settings:** the Forest card shows mountains behind darker pines, and its hint reads "A village in the woods: mountains, pines, mossy roofs and deep greens."
- **How it was checked without a browser:** the real `buildIsland` output was dumped and drawn with the same tiles and colours in a small Python script. Paths were simplified.

## Tests
- **API** (`account.test.js`): `islandTheme` defaults to `garden`, round-trips `forest` through `/settings` and `/auth/me`, rejects `jungle` with a 400 on that field, and leaves other users alone. 13 tests pass.
- **Web** (`islandMap.test.js`): these rules now run for both looks:
  - every door can be reached (empty and fully decorated);
  - the sign boxes stay clear;
  - the mailbox stays on open ground.
- A new test checks that Forest has no round trees, at least 15 more pines than Garden, mushrooms and no wild flowers, and never two things on one tile.
- Another checks the village:
  - mountains along the whole top row except the river's two columns;
  - woods where the coast was, and less than half the water;
  - woods and mountains can't be walked on;
  - no stone wall tiles, and at least one log;
  - Garden has no woods or mountains.
- Web: 102 tests pass. The build passes.

## Not checked yet
- **In the browser:** the dev servers weren't running, so the pages haven't been looked at yet. That includes the island, the rooms in Forest, the picker at 375px and the fireflies.
- **Screenshots:** `npm run screenshots` now also takes `settings-look.png`, `island-forest.png` and `study-forest.png`. It switches the account to Forest for those shots and back afterwards. The README already links these three images, so they appear once it has run.
