# 2026-12-11: Phase 16, One island

The island is the only map, every room looks like it belongs on it, and Settings opens on a profile.

## Built

- **No sidebar** (`components/AppLayout.jsx`): the menu, the phone top bar and drawer, and the "← Back to my little world" link are gone. The layout keeps the idle warning and the confirm-your-email banner.
- **The phone booth** (`features/island/islandMap.js`):
  - a new building east of the river, below the tower, opening `/calls`;
  - two trees moved out of its way;
  - the companion has lines for it and a "Step inside" choice (`features/companion/script.js`);
  - the island test checks every door can still be reached.
- **Room signs** (`components/RoomHeader.jsx`):
  - every room starts with wooden signs: "← My little world › The study › A memory";
  - the room you're in is a dark plank, and the others are links;
  - on phones the middle signs fold away;
  - the entry and letter editors put their save status (or letter status) beside the signs, in the sticky bar;
  - an entry opened from the garden leads back to the garden.
- **One palette** (`styles/index.css`):
  - the general tokens (`--bg`, `--surface`, `--text`, `--accent`…) now point at the island's paper, wood and ink;
  - the page ground is sand (`#ecdcbc`) and the accent is a deep leaf (`#2f6a3a`);
  - the dark theme, the follow-the-device theme and the accent overrides are deleted, and `AuthGates` no longer sets `data-theme` or `data-accent`.
- **Shared pieces:**
  - buttons are wooden, with an edge and a pressed step;
  - inputs are paper with a wooden edge;
  - page titles use the pixel font;
  - a new `.card` class;
  - the main cards in the study, garden, paint shed and tower (and every Settings section) got the wooden edge.
- **Personas** (`features/profile/personas.js`):
  - 8 characters: sprout, ember, tide, plum, moss, dusk, honey, frost;
  - `spriteUrl()` recolours the person sprite's hair, skin and shirt by persona instead of by accent;
  - the walking player, the HUD card and the Settings picker all use it.
- **API:**
  - migration `0006_profile` adds `users.bio` (≤ 280 characters, with a CHECK) and `users.persona` (default `sprout`);
  - both columns are in `/auth/me`, `/settings` and the export;
  - `PATCH /settings` takes them;
  - new `POST /auth/email` (password needed, the new address starts unconfirmed, and the verification mail says it's a change; uses the password-change rate limit).
- **Settings:**
  - Your profile (`#profile`, where the HUD ⚙️ lands): the persona picker (saves at once), name, username, and bio with a character count;
  - Email: shows the current address and whether it's confirmed, with a form to change it;
  - Password;
  - Your time and letters;
  - companion, support, collection and data, unchanged;
  - Leave the island (sign out);
  - the Appearance section is gone.
- **HUD:** shows the bio under your name on one line, and has a 🚪 sign-out button next to the ⚙️.

## Checked

- **Contrast (WCAG AA):**

  | Pair | Ratio |
  |---|---|
  | ink-soft on sand | 5.52 |
  | ink-soft on paper-2 | 6.01 |
  | accent on sand | 4.79 |
  | paper on the accent button | 5.88 |
  | paper on wood (the here-sign) | 5.28 |
  | danger on paper | 6.35 |
  | info text on info | 8.66 |

- `npm run build` in `apps/web` passes.

## Tests

- **API:** `test/profile.test.js` (11 tests): the default persona, bio and persona round-trip, an empty bio clears it, a long bio or an unknown persona is a 400 per field, isolation between users, the export, and change email (wrong password, same email, a taken one gives a 409, success makes the new address unconfirmed and usable for sign-in, signed out gives 401). Full API run: 133 passing.
- **Web:** 78 Vitest tests passing, including the island's door reachability with the phone booth.

## Not done yet

- **Not checked in the browser yet:** the dev servers are the owner's. To check:
  - every room at desktop and 375px;
  - the persona picker by keyboard;
  - the sticky editor bar;
  - the phone booth's tiles and sign on the map.
- **Columns left in place:** `settings.theme` and `settings.accent` are still in the database and the API, unused. Removing them would need a destructive migration.
