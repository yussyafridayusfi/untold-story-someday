import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useOutletContext, useSearchParams } from 'react-router';
import { MoodChip } from '../components/MoodChip.jsx';
import { SectionError } from '../components/QueryStatus.jsx';
import { RoomHeader } from '../components/RoomHeader.jsx';
import { SupportSheet } from '../components/SupportSheet.jsx';
import { gardenDayLabel, gardenSummary, isHeavyDay, plantFor } from '../features/calendar/garden.js';
import { useCalendarMonth } from '../features/calendar/useCalendar.js';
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

/** Check-in times in the user's own zone, since that's the zone their days are counted in. */
function formatTimeIn(iso, timeZone) {
  try {
    return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone }).format(new Date(iso));
  } catch {
    return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
  }
}

/** A flower or a seed, drawn small enough to sit on a day's strip of soil. Decorative only. */
function Plant({ plant, className = '' }) {
  if (plant.kind === 'soil') return null;
  const style = plant.mood ? { '--petal': plant.mood.color } : undefined;
  if (plant.kind === 'seed') {
    return (
      <svg className={`plant plant--seed ${className}`} viewBox="0 0 32 32" style={style} aria-hidden="true" focusable="false">
        <path className="plant__stem" d="M16 26 V19" />
        <path className="plant__leaf" d="M16 21 C12 21 10.5 18 11 16.5 C13.5 16.5 16 18 16 21 Z" />
        <path className="plant__leaf" d="M16 20 C20 20 21.5 17 21 15.5 C18.5 15.5 16 17 16 20 Z" />
        <ellipse className="plant__seed" cx="16" cy="27" rx="4.5" ry="3" />
      </svg>
    );
  }
  return (
    <svg
      className={`plant plant--flower plant--bloom-${plant.size} ${className}`}
      viewBox="0 0 32 32"
      style={style}
      aria-hidden="true"
      focusable="false"
    >
      <path className="plant__stem" d="M16 31 V14" />
      <path className="plant__leaf" d="M16 25 C11 25 9 21.5 9.5 19.5 C13 19.5 16 21.5 16 25 Z" />
      <g className="plant__petals">
        <circle cx="16" cy="5.5" r="4.2" />
        <circle cx="22.2" cy="10" r="4.2" />
        <circle cx="19.8" cy="17.2" r="4.2" />
        <circle cx="12.2" cy="17.2" r="4.2" />
        <circle cx="9.8" cy="10" r="4.2" />
      </g>
      <circle className="plant__heart" cx="16" cy="11.6" r="3.1" />
    </svg>
  );
}

function plotLine(plant, day) {
  if (plant.kind === 'flower') return `A flower grew from ${plural(day.entryCount, 'memory', 'memories')}.`;
  if (plant.kind === 'seed') return day.checkinCount === 1 ? 'A seed, from your check-in.' : `A seed, from ${day.checkinCount} check-ins.`;
  return 'Plain soil, ready whenever you are.';
}

function DayPanel({ date, day, isToday, from, timeZone, onFindSupport }) {
  if (!date) {
    return (
      <aside className="day-panel plot" aria-label="Selected day">
        <p className="day-panel__hint">Pick a day to see what grew there, or to plant a memory for it.</p>
      </aside>
    );
  }
  const plant = plantFor(day);
  const entries = day?.entries ?? [];
  const checkins = day?.checkins ?? [];
  return (
    <aside className="day-panel plot" aria-labelledby="day-panel-title">
      <div className={`plot__bed plot__bed--${plant.kind}`} aria-hidden="true">
        <Plant plant={plant} className="plant--large" />
      </div>

      <div className="plot__heading">
        <p className="page__eyebrow">{isToday ? 'Today' : 'Selected day'}</p>
        <h2 id="day-panel-title" className="day-panel__title">
          {formatEntryDate(date, { long: true })}
        </h2>
        <p className="plot__line">{plotLine(plant, day)}</p>
      </div>

      {entries.length ? (
        <section className="plot__section" aria-labelledby="plot-memories">
          <h3 id="plot-memories" className="plot__label">
            Memories
          </h3>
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
        </section>
      ) : null}

      {checkins.length ? (
        <section className="plot__section" aria-labelledby="plot-checkins">
          <h3 id="plot-checkins" className="plot__label">
            Check-ins
          </h3>
          <ul className="plot__checkins">
            {checkins.map((checkin) => (
              <li key={checkin.id} className="plot-checkin">
                <span className="plot-checkin__time">{formatTimeIn(checkin.createdAt, timeZone)}</span>
                {checkin.mood ? <MoodChip mood={checkin.mood} size="sm" /> : <span className="plot-checkin__words">In my own words</span>}
                {checkin.note ? <span className="plot-checkin__note">{checkin.note}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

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

      {isHeavyDay(day) ? (
        <div className="plot__support">
          <p>Some of this day felt heavy. You don't have to carry it alone.</p>
          <button type="button" className="btn btn--secondary btn--small" onClick={onFindSupport}>
            Find support
          </button>
        </div>
      ) : null}

      <Link to={`/journal/new?date=${date}`} state={{ from }} className="btn btn--primary btn--block">
        Plant a memory for this day
      </Link>
    </aside>
  );
}

export function CalendarPage() {
  const { settings } = useOutletContext();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const [supportOpen, setSupportOpen] = useState(false);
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
  const thisMonth = monthOf(today);
  const when = month === thisMonth ? 'current' : month < thisMonth ? 'past' : 'future';

  return (
    <section className="page page--calendar">
      <RoomHeader place="garden" />
      <header className="page__header">
        <h1 className="page__title">Memory garden</h1>
        <p className="page__intro">
          {calendar.isPending ? `Loading ${formatMonth(month)}…` : gardenSummary(days, formatMonth(month), when)}
        </p>
      </header>

      <div className="calendar-layout">
        <div className="calendar garden">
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
                    const plant = plantFor(day);
                    const isToday = date === today;
                    const isSelected = date === selected;
                    return (
                      <td key={date}>
                        <button
                          type="button"
                          data-date={date}
                          className={[
                            'day',
                            `day--${plant.kind}`,
                            isToday && 'day--today',
                            isSelected && 'day--selected',
                            date > today && 'day--future',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          style={plant.mood ? { '--mood': plant.mood.color } : undefined}
                          tabIndex={date === focusDate ? 0 : -1}
                          aria-pressed={isSelected}
                          aria-label={gardenDayLabel({ dateLabel: formatEntryDate(date, { long: true }), day, isToday })}
                          onClick={() => select(date)}
                          onKeyDown={(event) => onKeyDown(event, date)}
                        >
                          <span className="day__number" aria-hidden="true">
                            {Number(date.slice(8))}
                          </span>
                          {day?.letterCount ? <span className="letter-ring day__letter" aria-hidden="true" /> : null}
                          <span className="day__plot" aria-hidden="true">
                            <Plant plant={plant} />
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
              <Plant plant={{ kind: 'flower', mood: null, size: 1 }} className="plant--legend" /> memories, in the
              day's mood
            </li>
            <li>
              <Plant plant={{ kind: 'seed', mood: null, size: 1 }} className="plant--legend" /> a check-in
            </li>
            <li>
              <span className="letter-ring" aria-hidden="true" /> a letter is due
            </li>
          </ul>
        </div>

        <DayPanel
          date={selected}
          day={selected ? byDate.get(selected) : null}
          isToday={selected === today}
          from={from}
          timeZone={settings?.timezone}
          onFindSupport={() => setSupportOpen(true)}
        />
      </div>

      <SupportSheet open={supportOpen} onClose={() => setSupportOpen(false)} supportContact={settings?.supportContact} />
    </section>
  );
}
