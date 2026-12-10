# 2026-12-08: Phase 4, Letters to the future

## Built

- **API** (`apps/api/src/routes/letters.js`): list, read, create draft, edit, schedule, cancel and delete. One function, `letterRules`, decides the letter's phase and what is allowed, and every route uses it:
  - `draft` and `failed`: editable, can be scheduled.
  - `scheduled`: editable until 24 hours before `deliverAt`. An edit must leave it deliverable (body, recipient, a future date).
  - `sealed`: inside the last 24 hours. The body is not returned and edits get 409. Cancel still works and turns it back into a draft.
  - `due`: the date has passed and nothing sent it, so it opens in the app, read-only.
  - `sent` can't be changed; `sending` can't be deleted.
  - Rows are locked with `select ... for update` during changes, and another user's letter is a 404 on every route.
- **No email and no scheduler.** The route file starts with a TODO for the delivery worker. The page banner says "Email delivery is not enabled yet."
- **Letters page** (`/letters`): the banner, five presets (one year, six months, next New Year's Day, five years, blank), and the letters grouped as "Waiting to open", "Drafts" and "Opened". Dated presets open at 09:00 in your time zone and start the body with today's date.
- **Letter page** (`/letters/:id`):
  - A draft is a form: subject, "Send to", "Opens on" (in your settings time zone) and the letter. A hint warns when the date is less than 24 hours away.
  - A scheduled letter shows as a sealed envelope with the date and "Opens in ...". "Open to edit" is offered until it locks.
  - An opened letter shows the body read-only.
  - Cancel delivery and Delete ask for confirmation, with focus on "Keep it". Leaving with unsaved changes warns first.
- **Calendar:** creating, scheduling or cancelling a letter refreshes the calendar markers.
- **Tests:** `apps/api/test/letters.test.js`, 12 tests. 49 of 49 pass.

## Checked in the browser

Desktop and 375px mobile, light and dark mode: preset to draft, seal, open to edit, move the date inside 24 hours (sealed and locked straight away), cancel back to a draft with the body intact, the opened view, and an unknown id ("Letter not found"). No horizontal overflow, no tap targets under 44px, and text contrast above AA.

## Decided

- "Opened" letters are ones whose date has passed. Without email they can only be read in the app, which the note on the letter explains.
- Cancel is allowed while sealed, because it only stops delivery. Editing is not.
- "In 12 months" reads as "next year".

## Test data

- The browser test account has a one-year letter whose date was moved into the past in the database, to show the opened view.
