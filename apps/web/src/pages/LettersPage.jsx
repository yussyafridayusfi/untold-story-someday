import { Link, useNavigate, useOutletContext } from 'react-router';
import { FormAlert } from '../components/Form.jsx';
import { SectionError, SectionLoading } from '../components/QueryStatus.jsx';
import { LETTER_PRESETS, presetDraft } from '../features/letters/presets.js';
import { useCreateLetter, useLetters } from '../features/letters/useLetters.js';
import { formatDateTime, relativeTime } from '../lib/dates.js';

/** Shown wherever letters are, until a delivery worker exists (see apps/api/src/routes/letters.js). */
export function DeliveryBanner() {
  return (
    <div className="delivery-banner" role="note">
      <p className="delivery-banner__title">Email delivery is not enabled yet.</p>
      <p>Scheduled letters are kept safe and open here in the app on their date. No email is sent.</p>
    </div>
  );
}

/** A short, plain status for a letter, from the rules the API returns. */
export function letterStatus(letter, timeZone) {
  switch (letter.phase) {
    case 'scheduled':
      return { tone: 'open', label: 'Scheduled', detail: `Editable until ${formatDateTime(letter.lockAt, timeZone, { short: true })}` };
    case 'sealed':
      return { tone: 'sealed', label: 'Sealed', detail: 'Locked in the last 24 hours before it opens' };
    case 'due':
      return { tone: 'due', label: 'Opened', detail: 'Its date has come. Read it here.' };
    case 'sent':
      return { tone: 'due', label: 'Delivered', detail: 'Sent by email' };
    case 'sending':
      return { tone: 'sealed', label: 'Sending', detail: 'On its way' };
    case 'failed':
      return { tone: 'draft', label: 'Not delivered', detail: 'Delivery failed; it is a draft again' };
    default:
      return { tone: 'draft', label: 'Draft', detail: letter.deliverAt ? 'Not scheduled yet' : 'No date yet' };
  }
}

function LetterCard({ letter, timeZone }) {
  const status = letterStatus(letter, timeZone);
  return (
    <li>
      <Link to={`/letters/${letter.id}`} className={`letter-card letter-card--${status.tone}`}>
        <span className="letter-card__seal" aria-hidden="true" />
        <span className="letter-card__body">
          <span className="letter-card__top">
            <span className="letter-card__subject">{letter.subject || 'Untitled letter'}</span>
            <span className={`letter-status letter-status--${status.tone}`}>{status.label}</span>
          </span>
          <span className="letter-card__meta">
            {letter.deliverAt ? (
              <>
                {letter.phase === 'due' || letter.phase === 'sent' ? 'Opened ' : 'Opens '}
                <time dateTime={letter.deliverAt}>{formatDateTime(letter.deliverAt, timeZone, { short: true })}</time>
                {' · '}
                {relativeTime(letter.deliverAt)}
              </>
            ) : (
              'No delivery date'
            )}
          </span>
          <span className="letter-card__detail">{status.detail}</span>
        </span>
      </Link>
    </li>
  );
}

function LetterGroup({ title, letters, timeZone }) {
  if (!letters.length) return null;
  return (
    <section className="letter-group" aria-label={title}>
      <h2 className="section-title">
        {title} <span className="letter-group__count">({letters.length})</span>
      </h2>
      <ul className="letter-list">
        {letters.map((letter) => (
          <LetterCard key={letter.id} letter={letter} timeZone={timeZone} />
        ))}
      </ul>
    </section>
  );
}

export function LettersPage() {
  const { settings } = useOutletContext();
  const timeZone = settings?.timezone;
  const navigate = useNavigate();
  const letters = useLetters();
  const create = useCreateLetter();

  const start = (preset) =>
    create.mutate(presetDraft(preset, { timeZone, recipientEmail: settings?.defaultLetterEmail }), {
      onSuccess: (letter) => navigate(`/letters/${letter.id}`, { state: { justCreated: true } }),
    });

  const items = letters.data ?? [];
  const upcoming = items.filter((l) => ['scheduled', 'sealed', 'sending'].includes(l.phase));
  const drafts = items.filter((l) => l.phase === 'draft' || l.phase === 'failed');
  const opened = items.filter((l) => l.phase === 'due' || l.phase === 'sent').reverse();

  return (
    <section className="page">
      <header className="page__header">
        <h1 className="page__title">Letter to My Future</h1>
        <p className="page__intro">
          Write to yourself now and seal it until a date you choose. You can change a scheduled letter until 24 hours
          before it opens.
        </p>
      </header>

      <DeliveryBanner />

      <section className="presets" aria-labelledby="presets-title">
        <h2 id="presets-title" className="section-title">
          Start a letter
        </h2>
        {create.isError ? <FormAlert>Couldn't start a letter. {create.error.message}</FormAlert> : null}
        <ul className="preset-list">
          {LETTER_PRESETS.map((preset) => (
            <li key={preset.id}>
              <button
                type="button"
                className="preset"
                onClick={() => start(preset)}
                disabled={create.isPending}
              >
                <span className="preset__label">{preset.label}</span>
                <span className="preset__detail">{preset.detail}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {letters.isPending ? (
        <SectionLoading label="Loading letters" />
      ) : letters.isError ? (
        <SectionError error={letters.error} onRetry={letters.refetch} what="your letters" />
      ) : items.length === 0 ? (
        <div className="empty">
          <p className="empty__label">No letters yet</p>
          <p className="empty__text">Pick a starting point above. It's saved as a draft until you seal it.</p>
        </div>
      ) : (
        <>
          <LetterGroup title="Waiting to open" letters={upcoming} timeZone={timeZone} />
          <LetterGroup title="Drafts" letters={drafts} timeZone={timeZone} />
          <LetterGroup title="Opened" letters={opened} timeZone={timeZone} />
        </>
      )}
    </section>
  );
}
