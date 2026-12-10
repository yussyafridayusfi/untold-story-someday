import { useEffect, useMemo, useRef } from 'react';
import { Link, useLocation, useOutletContext, useSearchParams } from 'react-router';
import { MoodChip } from '../components/MoodChip.jsx';
import { SectionError } from '../components/QueryStatus.jsx';
import { dayMoods, dominantMood, useCalendarMonth } from '../features/calendar/useCalendar.js';
import {
  addDays,
  addMonths,
  daysInMonth,
  formatEntryDate,
  formatMonth,
  isValidDate,
  isValidMonth,
  isoWeekday,
  localeFirstDay,
  monthOf,
  todayIn,
  weekdayNames,
} from '../lib/dates.js';

const MAX_DOTS = 3;

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Weeks of the month as rows of 7 cells; cells outside the month are null. */
function buildWeeks(month, firstDay) {
  const first = `${month}-01`;
  const leading = (isoWeekday(first) - firstDay + 7) % 7;
  const cells = [...Array(leading).fill(null)];
  for (let d = 0; d < daysInMonth(month); d += 1) cells.push(addDays(first, d));
  while (cells.length % 7) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

function dayLabel(date, day, isToday) {
  const parts = [formatEntryDate(date, { long: true })];
  if (isToday) parts.push('today');
  if (day?.entryCount) {
    const moods = dayMoods(day.entries).map((m) => m.name);
    parts.push(plural(day.entryCount, 'entry', 'entries') + (moods.length ? ` (${moods.join(', ')})` : ''));
  } else {
    parts.push('no entries');
  }
  if (day?.letterCount) parts.push(plural(day.letterCount, 'letter due', 'letters due'));
  return parts.join(', ');
}

function MonthSummary({ days, month, isPending }) {
  if (isPending) return <p className="page__intro">Loading {formatMonth(month)}…</p>;
  const written = days.filter((d) => d.entryCount > 0);
  if (written.length === 0) return <p className="page__intro">Nothing written in {formatMonth(month)} yet.</p>;

  const total = written.reduce((sum, d) => sum + d.entryCount, 0);
  const counts = new Map();
  for (const day of written) {
    for (const entry of day.entries) {
      if (!entry.mood) continue;
      const current = counts.get(entry.mood.id) ?? { mood: entry.mood, count: 0 };
      current.count += 1;
      counts.set(entry.mood.id, current);
    }
  }
  // "Most often" only when one mood clearly leads; a tie of ones says nothing.
  const [first, second] = [...counts.values()].sort((a, b) => b.count - a.count);
  const top = first && first.count >= 2 && (!second || first.count > second.count) ? first : null;

  return (
    <p className="page__intro calendar-summary">
      {plural(total, 'entry', 'entries')} on {plural(written.length, 'day', 'days')}
      {top ? (
        <>
          <span aria-hidden="true">·</span>
          most often <MoodChip mood={top.mood} size="sm" />
        </>
      ) : null}
    </p>
  );
}

function DayPanel({ date, day, isToday, from }) {
  if (!date) {
    return (
      <aside className="day-panel" aria-label="Selected day">
        <p className="day-panel__hint">Pick a day to see what you wrote, or to write for that date.</p>
      </aside>
    );
  }
  const entries = day?.entries ?? [];
  return (
    <aside className="day-panel" aria-labelledby="day-panel-title">
      <p className="page__eyebrow">{isToday ? 'Today' : 'Selected day'}</p>
      <h2 id="day-panel-title" className="day-panel__title">
        {formatEntryDate(date, { long: true })}
      </h2>

      {entries.length ? (
        <ul className="day-panel__entries">
          {entries.map((entry) => (
            <li key={entry.id}>
              <Link to={`/journal/${entry.id}`} state={{ from }} className="day-entry">
                <span className="day-entry__title">{entry.title || 'Untitled'}</span>
                {entry.mood ? <MoodChip mood={entry.mood} size="sm" /> : null}
                {entry.excerpt ? <span className="day-entry__excerpt">{entry.excerpt}</span> : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="day-panel__empty">Nothing written on this day.</p>
      )}

      {day?.letterCount ? (
        <p className="day-panel__letters">
          <span className="letter-ring" aria-hidden="true" />
          <span>
            {day.letterCount === 1
              ? 'A letter to your future self is due on this day. '
              : `${day.letterCount} letters to your future self are due on this day. `}
            <Link to="/letters">See letters</Link>
          </span>
        </p>
      ) : null}

      <Link to={`/journal/new?date=${date}`} state={{ from }} className="btn btn--primary btn--block">
        {entries.length ? 'Write another entry for this day' : 'Write an entry for this day'}
      </Link>
    </aside>
  );
}

export function CalendarPage() {
  const { settings } = useOutletContext();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const today = todayIn(settings?.timezone);

  const month = isValidMonth(params.get('month')) ? params.get('month') : monthOf(today);
  const requestedDay = params.get('day');
  const selected = isValidDate(requestedDay) && monthOf(requestedDay) === month
    ? requestedDay
    : monthOf(today) === month
      ? today
      : null;

  const calendar = useCalendarMonth(month);
  const days = calendar.data?.month === month ? calendar.data.days : [];
  const byDate = useMemo(() => new Map(days.map((d) => [d.date, d])), [days]);

  const firstDay = useMemo(localeFirstDay, []);
  const weeks = useMemo(() => buildWeeks(month, firstDay), [month, firstDay]);
  const weekdays = useMemo(() => ({ short: weekdayNames(firstDay, 'short'), long: weekdayNames(firstDay, 'long') }), [firstDay]);

  // The day button that holds keyboard focus: the selected day, else today, else the 1st.
  const focusDate = selected ?? `${month}-01`;
  const gridRef = useRef(null);
  const moveFocus = useRef(false);

  const select = (date, { focus = false } = {}) => {
    moveFocus.current = focus;
    setParams({ month: monthOf(date), day: date }, { replace: true });
  };
  const goToMonth = (delta) => {
    const target = addMonths(selected ?? `${month}-01`, delta);
    setParams({ month: monthOf(target), day: target }, { replace: true });
  };

  // After arrow-key navigation (possibly into another month), focus follows the selection.
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    gridRef.current?.querySelector(`[data-date="${focusDate}"]`)?.focus();
  }, [focusDate]);

  const onKeyDown = (event, date) => {
    const weekStart = addDays(date, -((isoWeekday(date) - firstDay + 7) % 7));
    const moves = {
      ArrowLeft: () => addDays(date, -1),
      ArrowRight: () => addDays(date, 1),
      ArrowUp: () => addDays(date, -7),
      ArrowDown: () => addDays(date, 7),
      Home: () => weekStart,
      End: () => addDays(weekStart, 6),
      PageUp: () => addMonths(date, -1),
      PageDown: () => addMonths(date, 1),
    };
    if (!moves[event.key]) return;
    event.preventDefault();
    select(moves[event.key](), { focus: true });
  };

  const from = location.pathname + location.search;
  const prevMonth = monthOf(addMonths(`${month}-01`, -1));
  const nextMonth = monthOf(addMonths(`${month}-01`, 1));

  return (
    <section className="page page--calendar">
      <header className="page__header">
        <h1 className="page__title">Calendar Notes</h1>
        <MonthSummary days={days} month={month} isPending={calendar.isPending} />
      </header>

      <div className="calendar-layout">
        <div className="calendar">
          <div className="calendar__bar">
            <h2 className="calendar__month" aria-live="polite">
              {formatMonth(month)}
            </h2>
            <div className="calendar__nav">
              <button
                type="button"
                className="btn btn--secondary btn--small"
                onClick={() => goToMonth(-1)}
                aria-label={`Previous month, ${formatMonth(prevMonth)}`}
              >
                {formatMonth(prevMonth, { short: true }).split(' ')[0]}
              </button>
              <button
                type="button"
                className="btn btn--secondary btn--small"
                onClick={() => select(today)}
                disabled={selected === today}
              >
                Today
              </button>
              <button
                type="button"
                className="btn btn--secondary btn--small"
                onClick={() => goToMonth(1)}
                aria-label={`Next month, ${formatMonth(nextMonth)}`}
              >
                {formatMonth(nextMonth, { short: true }).split(' ')[0]}
              </button>
            </div>
          </div>

          {calendar.isError ? (
            <SectionError error={calendar.error} onRetry={calendar.refetch} what={formatMonth(month)} />
          ) : null}

          <table className={`calendar__grid${calendar.isFetching ? ' calendar__grid--loading' : ''}`} ref={gridRef}>
            <caption className="visually-hidden">
              {formatMonth(month)}. Use the arrow keys to move between days, Page Up and Page Down to change month.
            </caption>
            <thead>
              <tr>
                {weekdays.short.map((name, i) => (
                  <th key={name} scope="col" abbr={weekdays.long[i]}>
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weeks.map((week) => (
                <tr key={week.find(Boolean)}>
                  {week.map((date, i) => {
                    if (!date) return <td key={`blank-${i}`} className="calendar__blank" />;
                    const day = byDate.get(date);
                    const moods = day ? dayMoods(day.entries) : [];
                    const tint = day ? dominantMood(day.entries) : null;
                    const isToday = date === today;
                    const isSelected = date === selected;
                    return (
                      <td key={date}>
                        <button
                          type="button"
                          data-date={date}
                          className={[
                            'day',
                            isToday && 'day--today',
                            isSelected && 'day--selected',
                            day?.entryCount && 'day--written',
                            date > today && 'day--future',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          style={tint ? { '--mood': tint.color } : undefined}
                          tabIndex={date === focusDate ? 0 : -1}
                          aria-pressed={isSelected}
                          aria-label={dayLabel(date, day, isToday)}
                          onClick={() => select(date)}
                          onKeyDown={(event) => onKeyDown(event, date)}
                        >
                          <span className="day__number" aria-hidden="true">
                            {Number(date.slice(8))}
                          </span>
                          <span className="day__marks" aria-hidden="true">
                            {moods.slice(0, MAX_DOTS).map((mood) => (
                              <span key={mood.id} className="mood-dot" style={{ '--mood': mood.color }} />
                            ))}
                            {moods.length > MAX_DOTS ? <span className="day__more">+{moods.length - MAX_DOTS}</span> : null}
                            {day?.entryCount && moods.length === 0 ? <span className="mood-dot mood-dot--none" /> : null}
                            {day?.letterCount ? <span className="letter-ring" /> : null}
                          </span>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>

          <ul className="calendar__legend" aria-label="Legend">
            <li>
              <span className="mood-dot" style={{ '--mood': 'var(--accent)' }} aria-hidden="true" /> a mood you wrote
            </li>
            <li>
              <span className="mood-dot mood-dot--none" aria-hidden="true" /> an entry without a mood
            </li>
            <li>
              <span className="letter-ring" aria-hidden="true" /> a letter is due
            </li>
          </ul>
        </div>

        <DayPanel date={selected} day={selected ? byDate.get(selected) : null} isToday={selected === today} from={from} />
      </div>
    </section>
  );
}
