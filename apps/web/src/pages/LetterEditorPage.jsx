import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useOutletContext, useParams } from 'react-router';
import { Field, FormAlert } from '../components/Form.jsx';
import { SectionError, SectionLoading } from '../components/QueryStatus.jsx';
import {
  useCancelLetter,
  useDeleteLetter,
  useLetter,
  useSaveLetter,
  useScheduleLetter,
} from '../features/letters/useLetters.js';
import { fieldErrors } from '../lib/api.js';
import { formatDateTime, isoToZonedInput, relativeTime, zonedInputToIso } from '../lib/dates.js';
import { DeliveryBanner, letterStatus } from './LettersPage.jsx';

const DAY_MS = 24 * 60 * 60 * 1000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const formFromLetter = (letter, timeZone) => ({
  subject: letter.subject ?? '',
  body: letter.body ?? '',
  recipientEmail: letter.recipientEmail ?? '',
  deliverLocal: letter.deliverAt ? isoToZonedInput(letter.deliverAt, timeZone) : '',
});

const toBody = (form, timeZone) => ({
  subject: form.subject,
  body: form.body,
  recipientEmail: form.recipientEmail.trim() || null,
  deliverAt: form.deliverLocal ? zonedInputToIso(form.deliverLocal, timeZone) : null,
});

/** The same checks the API makes before a letter can be scheduled, so mistakes show at once. */
function scheduleErrors(form, timeZone) {
  const errors = {};
  if (!form.body.trim()) errors.body = ['Write something before sealing the letter'];
  if (!form.recipientEmail.trim()) errors.recipientEmail = ['Add the email it should go to'];
  else if (!EMAIL.test(form.recipientEmail.trim())) errors.recipientEmail = ['Enter a valid email address'];
  if (!form.deliverLocal) errors.deliverAt = ['Pick a delivery date and time'];
  else if (new Date(zonedInputToIso(form.deliverLocal, timeZone)) <= new Date()) errors.deliverAt = ['Pick a time in the future'];
  return errors;
}

/** A two-step button for actions worth a second look (delete, cancel delivery). */
function ConfirmButton({ label, question, confirmLabel, onConfirm, pending, tone = 'ghost' }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className={`btn btn--${tone} btn--small`} onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <div className="confirm" role="group" aria-label={label}>
      <p>{question}</p>
      <div className="panel__actions">
        <button type="button" className="btn btn--danger btn--small" onClick={onConfirm} disabled={pending}>
          {pending ? 'Working…' : confirmLabel}
        </button>
        {/* The question replaces the button that had focus; land on the safe choice. */}
        {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
        <button type="button" className="btn btn--ghost btn--small" onClick={() => setAsking(false)} autoFocus>
          Keep it
        </button>
      </div>
    </div>
  );
}

// ---------- Writing (draft, or a scheduled letter opened to edit) ----------

function LetterForm({ letter, timeZone, onClose, focusBody }) {
  const navigate = useNavigate();
  const isScheduled = letter.status === 'scheduled';
  const [form, setForm] = useState(() => formFromLetter(letter, timeZone));
  const [errors, setErrors] = useState({});
  const [dirty, setDirty] = useState(false);
  const [notice, setNotice] = useState(null);
  const bodyRef = useRef(null);

  const save = useSaveLetter();
  const schedule = useScheduleLetter();
  const cancel = useCancelLetter();
  const remove = useDeleteLetter();
  const failure = [save, schedule, cancel, remove].find((m) => m.isError)?.error;

  const update = (key) => (event) => {
    setForm((prev) => ({ ...prev, [key]: event.target.value }));
    setDirty(true);
    setNotice(null);
  };

  // Starting from a preset: the cursor goes to the end of the opening line, ready to write.
  useEffect(() => {
    if (!focusBody || !bodyRef.current) return;
    const el = bodyRef.current;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, [focusBody]);

  // Don't lose an unsaved letter to a closed tab.
  useEffect(() => {
    const warn = (event) => {
      if (dirty) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const handleError = (error) => setErrors(fieldErrors(error));

  const onSave = () => {
    if (isScheduled) {
      const problems = scheduleErrors(form, timeZone);
      setErrors(problems);
      if (Object.keys(problems).length) return;
    }
    save.mutate(
      { id: letter.id, ...toBody(form, timeZone) },
      {
        onSuccess: () => {
          setDirty(false);
          setErrors({});
          if (isScheduled) onClose?.();
          else setNotice('Draft saved.');
        },
        onError: handleError,
      },
    );
  };

  const onSchedule = () => {
    const problems = scheduleErrors(form, timeZone);
    setErrors(problems);
    if (Object.keys(problems).length) return;
    schedule.mutate(
      { id: letter.id, ...toBody(form, timeZone) },
      { onSuccess: () => setDirty(false), onError: handleError },
    );
  };

  const deliverIso = form.deliverLocal ? zonedInputToIso(form.deliverLocal, timeZone) : null;
  const sealsImmediately = deliverIso && new Date(deliverIso) > new Date() && new Date(deliverIso) - new Date() < DAY_MS;
  const busy = save.isPending || schedule.isPending;

  return (
    <form className="letter-form" onSubmit={(event) => event.preventDefault()} noValidate>
      {failure && !failure.issues.length ? <FormAlert>{failure.message}</FormAlert> : null}
      {notice ? <FormAlert tone="info">{notice}</FormAlert> : null}

      <div className="letter-form__meta">
        <Field label="Subject" errors={errors.subject}>
          {(props) => (
            <input {...props} className="input" value={form.subject} onChange={update('subject')} maxLength={200} />
          )}
        </Field>
        <Field label="Send to" errors={errors.recipientEmail} hint="Used once email delivery is turned on.">
          {(props) => (
            <input
              {...props}
              type="email"
              className="input"
              value={form.recipientEmail}
              onChange={update('recipientEmail')}
              autoComplete="email"
            />
          )}
        </Field>
        <Field
          label="Opens on"
          errors={errors.deliverAt}
          hint={
            sealsImmediately
              ? 'Less than 24 hours away, so it will be sealed straight away and can no longer be changed.'
              : `Time zone: ${timeZone}. You can change it until 24 hours before.`
          }
        >
          {(props) => (
            <input
              {...props}
              type="datetime-local"
              className="input"
              value={form.deliverLocal}
              onChange={update('deliverLocal')}
            />
          )}
        </Field>
      </div>

      <Field label="Letter" errors={errors.body}>
        {(props) => (
          <textarea
            {...props}
            ref={bodyRef}
            className="input letter-form__body"
            value={form.body}
            onChange={update('body')}
            rows={16}
            placeholder="Dear me,"
          />
        )}
      </Field>

      <div className="letter-form__actions">
        {isScheduled ? (
          <>
            <button type="button" className="btn btn--primary" onClick={onSave} disabled={busy}>
              {save.isPending ? 'Saving…' : 'Save and seal again'}
            </button>
            <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
              Close without saving
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn--primary" onClick={onSchedule} disabled={busy}>
              {schedule.isPending ? 'Sealing…' : 'Seal and schedule'}
            </button>
            <button type="button" className="btn btn--secondary" onClick={onSave} disabled={busy || !dirty}>
              {save.isPending ? 'Saving…' : dirty ? 'Save draft' : 'Draft saved'}
            </button>
          </>
        )}
        <span className="letter-form__spacer" />
        {isScheduled ? (
          <ConfirmButton
            label="Cancel delivery"
            question="Turn it back into a draft? It won't open on its date until you schedule it again."
            confirmLabel="Cancel delivery"
            onConfirm={() => cancel.mutate(letter.id, { onSuccess: () => setDirty(false) })}
            pending={cancel.isPending}
          />
        ) : (
          <ConfirmButton
            label="Delete letter"
            question="Delete this letter for good? This can't be undone."
            confirmLabel="Delete letter"
            onConfirm={() =>
              remove.mutate(letter.id, {
                onSuccess: () => {
                  setDirty(false);
                  navigate('/letters', { replace: true });
                },
              })
            }
            pending={remove.isPending}
          />
        )}
      </div>
    </form>
  );
}

// ---------- Sealed (scheduled or locked) ----------

function SealedLetter({ letter, timeZone, onOpen }) {
  const cancel = useCancelLetter();
  const editable = letter.phase === 'scheduled';
  return (
    <div className="envelope">
      <span className="envelope__seal" aria-hidden="true" />
      <p className="envelope__label">Sealed until</p>
      <p className="envelope__date">
        <time dateTime={letter.deliverAt}>{formatDateTime(letter.deliverAt, timeZone)}</time>
      </p>
      <p className="envelope__relative">Opens {relativeTime(letter.deliverAt)}</p>
      <dl className="envelope__facts">
        <div>
          <dt>Subject</dt>
          <dd>{letter.subject || 'Untitled letter'}</dd>
        </div>
        <div>
          <dt>Send to</dt>
          <dd>{letter.recipientEmail}</dd>
        </div>
      </dl>
      <p className="envelope__note">
        {editable
          ? `You can open it and make changes until ${formatDateTime(letter.lockAt, timeZone, { short: true })}.`
          : 'It is locked now: letters cannot be changed in the 24 hours before they open.'}
      </p>
      {cancel.isError ? <FormAlert>{cancel.error.message}</FormAlert> : null}
      <div className="panel__actions envelope__actions">
        {editable ? (
          <button type="button" className="btn btn--primary" onClick={onOpen}>
            Open to edit
          </button>
        ) : null}
        <ConfirmButton
          label="Cancel delivery"
          question={
            editable
              ? "Turn it back into a draft? It won't open on its date until you schedule it again."
              : 'Turn it back into a draft? This unseals it, so you can read and change it again.'
          }
          confirmLabel="Cancel delivery"
          onConfirm={() => cancel.mutate(letter.id)}
          pending={cancel.isPending}
        />
      </div>
    </div>
  );
}

// ---------- Opened ----------

function OpenedLetter({ letter, timeZone }) {
  const navigate = useNavigate();
  const remove = useDeleteLetter();
  return (
    <article className="opened-letter">
      <p className="opened-letter__meta">
        Written {formatDateTime(letter.createdAt, timeZone, { short: true })}
        {' · '}
        opened {formatDateTime(letter.deliverAt, timeZone, { short: true })}
      </p>
      <h2 className="opened-letter__subject">{letter.subject || 'Untitled letter'}</h2>
      <div className="opened-letter__body">{letter.body}</div>
      {letter.phase === 'due' ? (
        <p className="opened-letter__note">Email delivery isn't enabled yet, so it opened here instead.</p>
      ) : null}
      {remove.isError ? <FormAlert>{remove.error.message}</FormAlert> : null}
      <div className="panel__actions">
        <ConfirmButton
          label="Delete letter"
          question="Delete this letter for good? This can't be undone."
          confirmLabel="Delete letter"
          onConfirm={() => remove.mutate(letter.id, { onSuccess: () => navigate('/letters', { replace: true }) })}
          pending={remove.isPending}
        />
      </div>
    </article>
  );
}

// ---------- Page ----------

export function LetterEditorPage() {
  const { letterId } = useParams();
  const location = useLocation();
  const { settings } = useOutletContext();
  const timeZone = settings?.timezone ?? 'UTC';
  const letter = useLetter(letterId);
  const [editing, setEditing] = useState(false);

  // A cancelled or newly scheduled letter changes view; leave edit mode when its status changes.
  const status = letter.data?.status;
  useEffect(() => setEditing(false), [status]);

  if (letter.isPending) {
    return (
      <section className="page">
        <SectionLoading label="Opening letter" />
      </section>
    );
  }
  if (letter.isError) {
    return (
      <section className="page">
        {letter.error.status === 404 ? (
          <div className="empty">
            <p className="empty__label">Letter not found</p>
            <p className="empty__text">It may have been deleted.</p>
            <Link to="/letters" className="btn btn--secondary btn--small empty__action">
              All letters
            </Link>
          </div>
        ) : (
          <SectionError error={letter.error} onRetry={letter.refetch} what="this letter" />
        )}
      </section>
    );
  }

  const data = letter.data;
  const info = letterStatus(data, timeZone);
  const writable = data.phase === 'draft' || data.phase === 'failed' || (data.phase === 'scheduled' && editing);

  return (
    <section className="page page--letter">
      <div className="editor-bar">
        <Link to="/letters" className="editor-bar__back">
          All letters
        </Link>
        <span className={`letter-status letter-status--${info.tone}`}>{info.label}</span>
      </div>

      <header className="page__header">
        <p className="page__eyebrow">Letter to my future</p>
        <h1 className="page__title">{data.subject || 'Untitled letter'}</h1>
      </header>

      <DeliveryBanner />

      {writable ? (
        <LetterForm
          key={`${data.id}-${data.status}-${editing}`}
          letter={data}
          timeZone={timeZone}
          onClose={() => setEditing(false)}
          focusBody={Boolean(location.state?.justCreated) || editing}
        />
      ) : data.phase === 'scheduled' || data.phase === 'sealed' || data.phase === 'sending' ? (
        <SealedLetter letter={data} timeZone={timeZone} onOpen={() => setEditing(true)} />
      ) : (
        <OpenedLetter letter={data} timeZone={timeZone} />
      )}
    </section>
  );
}
