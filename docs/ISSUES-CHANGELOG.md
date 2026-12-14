# Issues changelog

Problems the owner reported after checking a phase, and what changed for each. Newest first.

## 2026-12-14: after Phase 19 (fixed in Phase 20)

| # | Where | Issue | What changed | Files |
| --- | --- | --- | --- | --- |
| 1 | The jar house | The "Add a note of your own" form sat open on the page. | A button now opens the form in a pop-up (a bottom sheet on phones), the same pop-up as "Leave a voicemail". The section is now "Your own notes", with the button, the list and the 50-note limit message. | `pages/JarPage.jsx`, `components/FormSheet.jsx`, `styles/index.css`, `styles/jar.css` |
| 2 | The phone booth | Two "Leave a voicemail" buttons did the same thing, one at the top and one at the bottom. | Only the top button stays. The bottom keeps "Close all the chests", once a chest has been opened. | `pages/CallsPage.jsx`, `styles/calls.css` |
| 3 | The study | The filters looked untidy: search, tag and dates were spread over three rows, and the labels didn't line up. | The mood chips are one row that scrolls sideways. Search, tag, from and to sit on one line, all the same height. Phones get search, then tag, then both dates side by side. | `styles/journal.css` |
| 4 | Sign-up | New users weren't told what to expect, and had to confirm a real email. | Sign-up says "This is your little world. Only you know what you're going through…", says any name will do, and that the email doesn't have to be real. Nothing is emailed at sign-up or on an email change, and the reminder banner is gone. Confirming is optional, from Settings, and only matters for letters by email. | `pages/RegisterPage.jsx`, `pages/SettingsPage.jsx`, `components/AppLayout.jsx`, `apps/api/src/routes/auth.js`, `apps/api/test/verification.test.js` |
