# 2026-12-11: Phase 17, See the whole island

No card covers a house any more, and the island can be dragged, pinched and zoomed.

## Built

- **HUD as a strip** (`features/island/Hud.jsx`, `styles/island.css`):
  - the profile and mood cards sit side by side on wide screens (stacked on phones);
  - the ⭐ quests button moved into the row with the date, ⚙️ and 🚪, and the quests open as a dropdown at every width (before, only on phones);
  - the phone row wraps.
- **Layout between the panels** (`features/island/Island.jsx`, new `features/island/camera.js`):
  - the island measures the HUD and the dialogue and keeps the map between them;
  - from 600px wide the frame grows to fit HUD + whole island + dialogue room, capped by the window height, at the largest fitting scale (whole numbers from 2×, never under 1.25×);
  - phones keep the old height, open at 1.25× and follow the person.
- **Gestures:**
  - drag (finger or mouse) to look around; under 8px of movement is a tap, and taps walk on release;
  - two-finger pinch zooms around the point between the fingers, from 4× down to the whole island;
  - ctrl + scroll (trackpad pinch) zooms on a computer;
  - − / + / "Whole island" buttons under the map, and `+` `-` `0` on the focused island;
  - the map is clamped so it never slides off, and walking out of view hands the camera back to the person;
  - transitions are off while a finger is down and when the scale changes; `touch-action: none` on the map.

## Tests

- `camera.test.js`, 5 new tests (layout on wide, short and phone screens, `boundAxis`, `zoomAround`). Web: 83 pass. `npm run build` passes.

## Not done yet

- Not checked in a browser: the dev servers are the owner's. Worth a look:
  - desktop, nothing covered;
  - 375px drag and pinch;
  - the quests dropdown;
  - the D-pad together with dragging.
- `touch-action: none` means a one-finger swipe on the island no longer scrolls the page on phones; the page still scrolls from anywhere outside the frame.
