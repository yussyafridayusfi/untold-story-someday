# Phase 20: Owner's fixes after Phase 19 (2026-12-14)

The owner checked Phase 19 and reported four issues. Each one is in [ISSUES-CHANGELOG.md](../ISSUES-CHANGELOG.md); the design is in [PLAN.md](../PLAN.md#phase-20-owners-fixes-after-phase-19).

## What was built

- **Jar note pop-up.** "Add a note of your own" is a button that opens the form in a pop-up. The pop-up is a new shared component, `FormSheet.jsx`. The voicemail pop-up now uses it too, and its CSS moved to `index.css` as `.form-sheet`.
- **One voicemail button.** The second "Leave a voicemail" at the bottom of the phone booth is gone.
- **Study filters on one line.** Mood chips in one scrolling row; search, tag, from and to on one line at one height; a phone layout below 560px.
- **Sign-up without confirmation.**
  - The sign-up card explains that this is your little world, and that the name and email can be anything.
  - The API no longer emails a link at sign-up or on an email change; the reminder banner is removed (`VerifyEmailBanner.jsx` deleted).
  - Settings → Email has an optional "Send me a link to confirm it", only needed for letters by email.

## Tests

- API: `verification.test.js` rewritten for the optional confirmation (nothing sent at sign-up or on an email change; a link from Settings confirms once, replaces older ones, expires). The full API suite: 148 pass.
- Web: 96 pass. Build passes.
- Checked in the browser on the owner's running servers (the `readme_demo` account), at 1100px, 1300px and 375px: the jar pop-up, the phone booth, the study filters, Settings and the sign-up page. The README images were retaken with `npm run screenshots`.

## Not done

- Nothing pending from these four issues.
