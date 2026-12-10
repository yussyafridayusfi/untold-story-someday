# 2026-12-08: Phase 3, Calendar Notes

## Built

- **API:** `GET /calendar?month=YYYY-MM`, one SQL query (CTEs plus a full join). It returns only the days that have entries or letters due. Each day carries its entries with mood, title and a 140-character excerpt, and a count of letters due. Entry dates are already calendar days. Letter `deliver_at` timestamps are placed on days in the user's own time zone (from `settings`), and drafts are left out.
- **Calendar Notes page** (`/calendar`):
  - A month grid that starts on the locale's first day of the week. Each day is tinted by its strongest mood (highest intensity, latest wins a tie), with up to 3 mood dots and a hollow ring for letters due.
  - A panel for the selected day lists its entries and offers "Write an entry for this day", which opens the editor with that date.
  - The month and day are kept in the URL.
  - Arrow keys, Home/End and PageUp/PageDown move between days and months, with a single tab stop. Each day's label reads its entries, moods and letters to screen readers.
- **Editor:** entries opened from the calendar show "Back to calendar" and return to the same day. Saving an entry or editing a mood refreshes the calendar.
- **Tests:** `apps/api/test/calendar.test.js`, 6 tests. They cover the month boundaries, letters on either side of midnight in Asia/Jakarta, drafts left out, and another user's data never showing. 37 of 37 pass.

## Decided

- The calendar is on the Calendar Notes page. The Dashboard is unchanged, as you asked; its placeholder still mentions a calendar.
- Leading and trailing cells for other months are blank, not dimmed days from those months.
- "Most often" appears only when one mood clearly leads (at least 2, and more than any other).

## Test data

- One scheduled letter (due 24 Dec 2026) was added directly in the database for the browser test account, to check the marker before phase 4.