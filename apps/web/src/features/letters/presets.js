import { addMonths, formatEntryDate, todayIn, zonedInputToIso } from '../../lib/dates.js';

// Letters land at 9:00 in the morning, the user's time, unless they change it.
const MORNING = 'T09:00';

const opening = (today) =>
  `Dear me,\n\nI'm writing this on ${formatEntryDate(today, { long: true })}. Right now, `;

/**
 * Starting points for a new letter. Each builds the draft's fields for "today" in the user's zone.
 * The body is only an opening line to write on from, never finished text.
 */
export const LETTER_PRESETS = [
  {
    id: 'year',
    label: 'One year from today',
    detail: 'The classic: what changes in a year?',
    build: (today, timeZone) => ({
      subject: 'To me, one year from now',
      body: `${opening(today)}`,
      deliverAt: zonedInputToIso(addMonths(today, 12) + MORNING, timeZone),
    }),
  },
  {
    id: 'six-months',
    label: 'Six months from now',
    detail: 'Check in on something you are starting.',
    build: (today, timeZone) => ({
      subject: 'Six months later',
      body: `${opening(today)}`,
      deliverAt: zonedInputToIso(addMonths(today, 6) + MORNING, timeZone),
    }),
  },
  {
    id: 'new-year',
    label: 'Next New Year’s Day',
    detail: 'Open it with the new calendar.',
    build: (today, timeZone) => ({
      subject: `For New Year’s Day ${Number(today.slice(0, 4)) + 1}`,
      body: `${opening(today)}`,
      deliverAt: zonedInputToIso(`${Number(today.slice(0, 4)) + 1}-01-01${MORNING}`, timeZone),
    }),
  },
  {
    id: 'five-years',
    label: 'Five years from now',
    detail: 'Far enough to forget what you wrote.',
    build: (today, timeZone) => ({
      subject: 'To me, five years on',
      body: `${opening(today)}`,
      deliverAt: zonedInputToIso(addMonths(today, 60) + MORNING, timeZone),
    }),
  },
  {
    id: 'blank',
    label: 'Blank letter',
    detail: 'Pick the date yourself.',
    build: () => ({ subject: '', body: '', deliverAt: null }),
  },
];

export function presetDraft(preset, { timeZone, recipientEmail }) {
  return { ...preset.build(todayIn(timeZone), timeZone), recipientEmail: recipientEmail ?? null };
}
