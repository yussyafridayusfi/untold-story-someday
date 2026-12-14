import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useOutletContext } from 'react-router';
import { FormAlert } from '../components/Form.jsx';
import { SectionError, SectionLoading } from '../components/QueryStatus.jsx';
import { defaultRecipient, emailLine, isArrivingSoon, opensLine, sortShelves } from '../features/letters/capsule.js';
import { LETTER_PRESETS, presetDraft } from '../features/letters/presets.js';
import { useCreateLetter, useLetters } from '../features/letters/useLetters.js';
import { formatDateTime, relativeTime } from '../lib/dates.js';
import { RoomHeader } from '../components/RoomHeader.jsx';

/** A short, plain status for a letter, from the rules the API returns. */
export function letterStatus(letter, timeZone) {
  switch (letter.phase) {
    case 'scheduled':
      return { tone: 'open', label: 'Sealed', detail: `You can still change it until ${formatDateTime(letter.lockAt, timeZone, { short: true })}` };
    case 'sealed':
      return { tone: 'sealed', label: 'Sealed', detail: 'Locked in the last 24 hours before it opens' };
    case 'due':
    case 'sending':
    case 'sent':
    case 'failed':
      return letter.openedAt
        ? { tone: 'opened', label: 'Opened', detail: `Opened ${relativeTime(letter.openedAt)}` }
        : { tone: 'due', label: 'Ready to open', detail: 'Its day has come' };
    default:
      return { tone: 'draft', label: 'Draft', detail: letter.deliverAt ? 'Not sealed yet' : 'No date yet' };
  }
}

/** A little envelope. Sealed ones carry a wax seal; ready ones glow. */
export function EnvelopeArt({ state, size = 'small' }) {
  return (
    <span className={`envelope-art envelope-art--${state} envelope-art--${size}`} aria-hidden="true">
      <span className="envelope-art__flap" />
      <span className="wax-seal" />
    </span>
  );
}

function ShelfCard({ letter, timeZone, state, ownEmail }) {
  const subject = letter.subject || 'Untitled letter';
  let line;
  if (state === 'ready') line = `Written ${relativeTime(letter.createdAt)}. Its day has come.`;
  else if (state === 'opened') line = `Opened ${relativeTime(letter.openedAt)}`;
  else line = opensLine(letter.deliverAt);

  return (
    <li>
      <Link to={`/letters/${letter.id}`} className={`shelf-card shelf-card--${state}`}>
        <EnvelopeArt state={state} />
        <span className="shelf-card__body">
          <span className="shelf-card__subject">{subject}</span>
          <span className="shelf-card__line">{line}</span>
          {emailLine(letter, ownEmail) ? <span className="shelf-card__email">{emailLine(letter, ownEmail)}</span> : null}
          {letter.deliverAt ? (
            <span className="shelf-card__date">
              <time dateTime={letter.deliverAt}>{formatDateTime(letter.deliverAt, timeZone, { short: true })}</time>
            </span>
          ) : null}
        </span>
        {state === 'ready' ? <span className="shelf-card__cta">Open it</span> : null}
      </Link>
    </li>
  );
}

function Shelf({ id, title, intro, letters, timeZone, state, ownEmail }) {
  if (!letters.length) return null;
  return (
    <section className={`shelf shelf--${state}`} aria-labelledby={id}>
      <h2 id={id} className="section-title">
        {title} <span className="shelf__count">({letters.length})</span>
      </h2>
      {intro ? <p className="shelf__intro">{intro}</p> : null}
      <ul className="shelf__list">
        {letters.map((letter) => (
          <ShelfCard key={letter.id} letter={letter} timeZone={timeZone} state={state} ownEmail={ownEmail} />
        ))}
      </ul>
    </section>
  );
}

function DraftTray({ drafts, timeZone }) {
  if (!drafts.length) return null;
  return (
    <section className="draft-tray" aria-labelledby="drafts-title">
      <h2 id="drafts-title" className="draft-tray__title">
        Drafts <span className="shelf__count">({drafts.length})</span>
      </h2>
      <ul className="draft-tray__list">
        {drafts.map((letter) => (
          <li key={letter.id}>
            <Link to={`/letters/${letter.id}`} className="draft-tray__item">
              <span className="draft-tray__subject">{letter.subject || 'Untitled letter'}</span>
              <span className="draft-tray__meta">
                {letter.deliverAt ? `for ${formatDateTime(letter.deliverAt, timeZone, { short: true })}` : 'no date yet'}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const TOWER_TABS = [
  { key: 'mailbox', label: 'Mailbox' },
  { key: 'write', label: 'Write to future me' },
];

/**
 * The tower's two menus: the mailbox (letters arrived, arriving and kept) and writing. #mailbox and
 * #write in the address pick one; arrow keys move between the tabs.
 */
function TowerTabs({ defaultTab, mailboxCount, mailbox, write }) {
  const location = useLocation();
  const navigate = useNavigate();
  const fromHash = TOWER_TABS.find((t) => `#${t.key}` === location.hash)?.key;
  const [chosen, setChosen] = useState(null);
  const tab = chosen ?? fromHash ?? defaultTab;
  const tabRefs = useRef({});

  const choose = (key, focus = false) => {
    setChosen(key);
    navigate({ hash: key }, { replace: true });
    if (focus) tabRefs.current[key]?.focus();
  };

  const onKeyDown = (event) => {
    const i = TOWER_TABS.findIndex((t) => t.key === tab);
    let next = null;
    if (event.key === 'ArrowRight') next = TOWER_TABS[(i + 1) % TOWER_TABS.length];
    if (event.key === 'ArrowLeft') next = TOWER_TABS[(i - 1 + TOWER_TABS.length) % TOWER_TABS.length];
    if (event.key === 'Home') next = TOWER_TABS[0];
    if (event.key === 'End') next = TOWER_TABS[TOWER_TABS.length - 1];
    if (!next) return;
    event.preventDefault();
    choose(next.key, true);
  };

  return (
    <div className="tower-tabs">
      <div className="tower-tabs__list" role="tablist" aria-label="The tower" onKeyDown={onKeyDown}>
        {TOWER_TABS.map((t) => (
          <button
            key={t.key}
            ref={(el) => {
              tabRefs.current[t.key] = el;
            }}
            type="button"
            role="tab"
            id={`tower-tab-${t.key}`}
            aria-selected={tab === t.key}
            aria-controls={`tower-panel-${t.key}`}
            tabIndex={tab === t.key ? 0 : -1}
            className={tab === t.key ? 'tower-tab tower-tab--on' : 'tower-tab'}
            onClick={() => choose(t.key)}
          >
            {t.key === 'mailbox' ? (
              <span aria-hidden="true">{mailboxCount ? '📬' : '📭'} </span>
            ) : (
              <span aria-hidden="true">✒️ </span>
            )}
            {t.label}
            {t.key === 'mailbox' && mailboxCount ? (
              <span className="tower-tab__count">
                {mailboxCount}
                <span className="visually-hidden"> arrived</span>
              </span>
            ) : null}
          </button>
        ))}
      </div>
      {TOWER_TABS.map((t) => (
        <div
          key={t.key}
          id={`tower-panel-${t.key}`}
          role="tabpanel"
          aria-labelledby={`tower-tab-${t.key}`}
          hidden={tab !== t.key}
          className="tower-tabs__panel"
        >
          {t.key === 'mailbox' ? mailbox : write}
        </div>
      ))}
    </div>
  );
}

export function LettersPage() {
  const { user, settings } = useOutletContext();
  const timeZone = settings?.timezone;
  const navigate = useNavigate();
  const letters = useLetters();
  const create = useCreateLetter();

  const start = (preset) =>
    create.mutate(presetDraft(preset, { timeZone, recipientEmail: defaultRecipient(user, settings) }), {
      onSuccess: (letter) => navigate(`/letters/${letter.id}`, { state: { justCreated: true } }),
    });

  const items = letters.data ?? [];
  const shelves = sortShelves(items);
  const soon = shelves.sealed.filter((letter) => isArrivingSoon(letter));
  const sealedLater = shelves.sealed.filter((letter) => !soon.includes(letter));

  return (
    <section className="page page--capsule">
      <RoomHeader place="attic" />
      <header className="page__header">
        <p className="page__eyebrow">The tower</p>
        <h1 className="page__title">Time capsule</h1>
        <p className="page__intro">
          Write to future you and seal it until a day you choose. It waits up here and opens on that day.
        </p>
      </header>

      {letters.isPending ? (
        <SectionLoading label="Loading letters" />
      ) : letters.isError ? (
        <SectionError error={letters.error} onRetry={letters.refetch} what="your letters" />
      ) : (
        <TowerTabs
          defaultTab={shelves.ready.length || soon.length ? 'mailbox' : 'write'}
          mailboxCount={shelves.ready.length}
          mailbox={
            items.some((l) => l.phase !== 'draft') ? (
              <>
                <Shelf
                  id="ready-title"
                  title="Ready to open"
                  intro="Past you left these here. Open one whenever you feel like it."
                  letters={shelves.ready}
                  timeZone={timeZone}
                  ownEmail={user?.email}
                  state="ready"
                />
                <Shelf
                  id="soon-title"
                  title="Arriving soon"
                  intro="These open within a week."
                  letters={soon}
                  timeZone={timeZone}
                  state="sealed"
                />
                <Shelf id="sealed-title" title="Sealed" letters={sealedLater} timeZone={timeZone} state="sealed" />
                <Shelf
                  id="opened-title"
                  title="Opened"
                  letters={shelves.opened}
                  timeZone={timeZone}
                  ownEmail={user?.email}
                  state="opened"
                />
              </>
            ) : (
              <div className="empty">
                <p className="empty__label">The mailbox is empty for now</p>
                <p className="empty__text">Letters you seal wait here until their day comes.</p>
              </div>
            )
          }
          write={
            <>
              <section className="presets" aria-labelledby="presets-title">
                <h2 id="presets-title" className="section-title">
                  Write a new letter
                </h2>
                {create.isError ? <FormAlert>Couldn't start a letter. {create.error.message}</FormAlert> : null}
                <ul className="preset-list">
                  {LETTER_PRESETS.map((preset) => (
                    <li key={preset.id}>
                      <button type="button" className="preset" onClick={() => start(preset)} disabled={create.isPending}>
                        <span className="preset__label">{preset.label}</span>
                        <span className="preset__detail">{preset.detail}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
              {shelves.drafts.length ? (
                <DraftTray drafts={shelves.drafts} timeZone={timeZone} />
              ) : (
                <p className="empty__text">Pick a starting point above. It stays a draft until you seal it.</p>
              )}
            </>
          }
        />
      )}
    </section>
  );
}
