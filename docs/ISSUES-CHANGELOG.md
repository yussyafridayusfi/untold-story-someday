# Issues changelog

Problems the owner reported after checking a phase, and what changed for each. Newest first.

## 2026-12-15: feature request (Phase 21)

| # | Where | Request | What changed | Files |
| --- | --- | --- | --- | --- |
| 2 | The island in Forest | "It's not only about colour": the forest should look like a forest, with mountains, and the houses like a village in the woods. | The sea becomes dense woods and the frame around the map turns to woods too; a mountain range with snow runs along the north and the river falls out of it; every house has wooden walls with moss or thatch roofs; pines are dark, with logs among them. | `features/island/islandMap.js`, `features/island/IslandCanvas.jsx`, `styles/index.css`, `styles/island.css`, `styles/settings.css`, `features/settings/islandTheme.js` |
| 1 | Settings, the island and every room | A theme setting with Garden and Forest; Forest should turn everything into a forest (trees, greens). | Settings → "Your island's look" with two cards. Forest swaps round trees for pines and adds more, shades the ground, puts mushrooms in place of wild flowers, turns the water teal and adds fireflies; every room's colours change through the palette tokens. Saved to the account and remembered in the browser. | `features/settings/islandTheme.js`, `pages/SettingsPage.jsx`, `components/AppLayout.jsx`, `main.jsx`, `features/island/islandMap.js`, `features/island/IslandCanvas.jsx`, `features/island/Island.jsx`, `styles/*.css`, `apps/api/src/db/schema.js`, `apps/api/src/routes/settings.js`, `apps/api/drizzle/0008_island_theme.sql` |

## 2026-12-14: after Phase 19 (fixed in Phase 20)

| # | Where | Issue | What changed | Files |
| --- | --- | --- | --- | --- |
| 1 | The jar house | The "Add a note of your own" form sat open on the page. | A button now opens the form in a pop-up (a bottom sheet on phones), the same pop-up as "Leave a voicemail". The section is now "Your own notes", with the button, the list and the 50-note limit message. | `pages/JarPage.jsx`, `components/FormSheet.jsx`, `styles/index.css`, `styles/jar.css` |
| 2 | The phone booth | Two "Leave a voicemail" buttons did the same thing, one at the top and one at the bottom. | Only the top button stays. The bottom keeps "Close all the chests", once a chest has been opened. | `pages/CallsPage.jsx`, `styles/calls.css` |
| 3 | The study | The filters looked untidy: search, tag and dates were spread over three rows, and the labels didn't line up. | The mood chips are one row that scrolls sideways. Search, tag, from and to sit on one line, all the same height. Phones get search, then tag, then both dates side by side. | `styles/journal.css` |
| 4 | Sign-up | New users weren't told what to expect, and had to confirm a real email. | Sign-up says "This is your little world. Only you know what you're going through…", says any name will do, and that the email doesn't have to be real. Nothing is emailed at sign-up or on an email change, and the reminder banner is gone. Confirming is optional, from Settings, and only matters for letters by email. | `pages/RegisterPage.jsx`, `pages/SettingsPage.jsx`, `components/AppLayout.jsx`, `apps/api/src/routes/auth.js`, `apps/api/test/verification.test.js` |
