/** Today's date as YYYY-MM-DD in the given IANA time zone (the user's setting, not the browser's). */
export function todayIn(timeZone) {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    new Date(),
  );
}

/** "Tue, 1 Dec 2026" for a YYYY-MM-DD string, without shifting it through any time zone. */
export function formatEntryDate(isoDate, { long = false } = {}) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat(undefined, {
    weekday: long ? 'long' : 'short',
    day: 'numeric',
    month: long ? 'long' : 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function formatTime(date) {
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date);
}

// ---------- Calendar math on plain YYYY-MM-DD / YYYY-MM strings (always via UTC, so no zone drift) ----------

const toUtc = (isoDate) => {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const fromUtc = (date) => date.toISOString().slice(0, 10);

export const isValidMonth = (value) => /^(19|20)\d{2}-(0[1-9]|1[0-2])$/.test(value ?? '');
export const isValidDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') && fromUtc(toUtc(value)) === value;

export const monthOf = (isoDate) => isoDate.slice(0, 7);

export function addDays(isoDate, days) {
  const date = toUtc(isoDate);
  date.setUTCDate(date.getUTCDate() + days);
  return fromUtc(date);
}

export function daysInMonth(month) {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** The same day of the month n months away, clamped (Jan 31 + 1 month = Feb 28). */
export function addMonths(isoDate, n) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + n, 1));
  const month = fromUtc(first).slice(0, 7);
  return `${month}-${String(Math.min(d, daysInMonth(month))).padStart(2, '0')}`;
}

/** ISO weekday: 1 = Monday ... 7 = Sunday. */
export const isoWeekday = (isoDate) => toUtc(isoDate).getUTCDay() || 7;

/** First day of the week for the browser's locale (1 = Monday, 7 = Sunday). */
export function localeFirstDay() {
  try {
    const locale = new Intl.Locale(navigator.language);
    const info = locale.getWeekInfo?.() ?? locale.weekInfo;
    return info?.firstDay ?? 1;
  } catch {
    return 1;
  }
}

export function formatMonth(month, { short = false } = {}) {
  return new Intl.DateTimeFormat(undefined, { month: short ? 'short' : 'long', year: 'numeric', timeZone: 'UTC' }).format(
    toUtc(`${month}-01`),
  );
}

// ---------- Date + time in the user's chosen time zone (letters) ----------

/** Wall-clock parts of an instant in a time zone. */
function zonedParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return { y: get('year'), m: get('month'), d: get('day'), h: get('hour'), mi: get('minute'), s: get('second') };
}

/** How far the zone is ahead of UTC at that instant, in ms. */
function zoneOffset(timestamp, timeZone) {
  const p = zonedParts(new Date(timestamp), timeZone);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(timestamp / 1000) * 1000;
}

/** "2026-12-24T09:00" read as wall time in `timeZone` → ISO instant. Handles DST shifts. */
export function zonedInputToIso(local, timeZone) {
  const [date, time] = local.split('T');
  const [y, m, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  const asUtc = Date.UTC(y, m - 1, d, h, mi);
  let instant = asUtc - zoneOffset(asUtc, timeZone);
  const corrected = asUtc - zoneOffset(instant, timeZone);
  if (corrected !== instant) instant = corrected;
  return new Date(instant).toISOString();
}

/** ISO instant → "2026-12-24T09:00" as wall time in `timeZone` (for <input type="datetime-local">). */
export function isoToZonedInput(iso, timeZone) {
  const p = zonedParts(new Date(iso), timeZone);
  const pad = (n) => String(n).padStart(2, '0');
  return `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.h)}:${pad(p.mi)}`;
}

/** "Thursday, December 24, 2026 at 9:00 AM" in `timeZone`. */
export function formatDateTime(iso, timeZone, { short = false } = {}) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    dateStyle: short ? 'medium' : 'full',
    timeStyle: 'short',
  }).format(new Date(iso));
}

/** "in 3 weeks", "2 days ago". */
export function relativeTime(iso, now = Date.now()) {
  const diff = new Date(iso).getTime() - now;
  const abs = Math.abs(diff);
  const units = [
    // A year from today can be 365 days minus a few hours; still "next year", not "in 12 months".
    ['year', 360 * 864e5],
    ['month', 30.44 * 864e5],
    ['week', 7 * 864e5],
    ['day', 864e5],
    ['hour', 36e5],
    ['minute', 6e4],
  ];
  const format = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
  for (const [unit, ms] of units) {
    if (abs >= ms || unit === 'minute') return format.format(Math.round(diff / ms), unit);
  }
  return '';
}

/** Weekday names starting on `firstDay`, e.g. ['Mon', 'Tue', ...]. */
export function weekdayNames(firstDay, style = 'short') {
  const format = new Intl.DateTimeFormat(undefined, { weekday: style, timeZone: 'UTC' });
  // 2024-01-01 was a Monday (ISO weekday 1).
  return Array.from({ length: 7 }, (_, i) => format.format(toUtc(addDays('2024-01-01', (firstDay - 1 + i) % 7))));
}
