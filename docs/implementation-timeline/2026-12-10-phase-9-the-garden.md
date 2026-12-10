# 2026-12-10: Phase 9, The garden

The calendar is now the **Memory garden**. Every day is a strip of soil. Memories grow flowers, check-ins plant seeds, and an empty day stays plain soil.

## Built

- **API** (`routes/calendar.js`): each day now also carries `checkinCount`, `checkins` (in order: mood, intensity, energy, note, time) and `latestMood`. `latestMood` is the mood of the day's latest check-in that named one, so a later "in my own words" check-in doesn't clear it. It's still one query for the month. Check-ins are grouped by `checkin_date`, which is already the user's own day when the check-in is made. Their moods are joined on the same user.
- **Garden logic** (`features/calendar/garden.js`):
  - `plantFor(day)`:
    - A day with memories grows a **flower**. Its colour is the dominant mood (`dominantMood`, reused from `useCalendar.js`). With no mood on any memory, it uses the day's check-in mood, else it's a plain cream flower. It gets bigger with each memory, up to 3.
    - A day with only check-ins shows a **seed**, tinted by the latest mood.
    - Anything else is **soil**.
  - `isHeavyDay(day)`: true when a memory or check-in that day has a heavy mood. Uses `moodWeight` from the companion script.
  - `gardenSummary(...)` writes the line under the title.
  - `gardenDayLabel(...)` writes each day's screen-reader label.
- **Grid** (`pages/CalendarPage.jsx`, `styles/calendar.css`):
  - Each cell has a soil strip, with an SVG flower or seed standing on it.
  - A bloomed day gets a faint wash of its mood.
  - Empty days, past or future, look exactly alike, with nothing that reads as missed.
  - The letter ring moved to the top-right corner.
  - The roving tabindex, arrow keys, Home/End, Page Up/Down and the `?month=&day=` params are unchanged.
  - Plants grow in briefly, but not under reduced motion.
  - The legend reads: a flower for memories (in the day's mood), a seed for a check-in, a ring for a letter due.
- **Garden-plot card** (the day panel):
  - A bed of soil with the day's plant drawn large.
  - A line: "A flower grew from 2 memories.", "A seed, from your check-in." or "Plain soil, ready whenever you are."
  - The day's **Memories** (links to the editor) and **Check-ins** (time in the user's zone, mood chip or "In my own words", and the note).
  - Letters due.
  - On a heavy day: "Some of this day felt heavy. You don't have to carry it alone." with **Find support**, which opens `SupportSheet`.
  - **Plant a memory for this day** opens `/journal/new?date=`.
- **Summary**:
  - "Your garden bloomed on 5 days this month, and 1 seed is planted."
  - Seeds only: "2 seeds planted this month."
  - A past month with nothing: "A quiet month in the garden."
  - The current month with nothing: "The soil is ready. Plant a memory whenever you like."
- The page title is now "Memory garden", to match the nav. `dayMoods` (used only by the old dots) was removed.

## Fixed while checking

- The seed was too small to make out on a day cell. It's bigger now (26px, or 18px on phones), and the soil is a touch deeper so it shows in dark mode.

## Checked by hand (headless Chromium against the running dev servers, with a throwaway `@auth-test.invalid` account, deleted afterwards)

- **December, desktop:**
  - Flowers in Calm, Happy, Grateful and Sad colours; 1, 2 and 4 memories give three sizes; a memory without a mood gives a plain flower.
  - Today has two check-ins and shows a seed. Its card lists both and offers "Find support", because one was Anxious.
- **Dec 7 (Sad):** the card shows the memory and "Find support".
- **Keyboard:** focus on Dec 7, ArrowRight selects Dec 8, moves focus there and updates the URL.
- **Phone (375px):** the page is 375px wide with no sideways scroll; the grid, legend and card all fit.
- **Dark mode, an empty November:** the summary is "A quiet month in the garden.", and the cells are plain soil.

## Tests

- `apps/api/test/calendar.test.js`: 10 tests (5 new). They cover:
  - check-ins listed in order with `latestMood`, where a words-only check-in keeps the last named mood;
  - entries, check-ins and letters on one day sharing one row;
  - month edges: Nov 30 and Jan 1 stay out of December;
  - a check-in made at 01:00 Jakarta time (18:00 UTC the day before) showing on the Jakarta day;
  - a check-in made now showing on the user's today;
  - user isolation, including another user's check-in notes and mood ids.
- `apps/web/src/features/calendar/garden.test.js` (new, Vitest), 11 tests:
  - flower colour, fallback and cap;
  - seed and soil;
  - heavy days;
  - the summary in every case, and that it never says "missed", "streak" or "no entries";
  - the day labels.
- `npm test`: API 84/84, web 36/36. `npm run build` passes.

## Not done yet

- Phase 10, the paint shed: My emotions.
