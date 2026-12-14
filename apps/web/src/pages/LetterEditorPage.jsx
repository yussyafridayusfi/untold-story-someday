import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useOutletContext, useParams } from 'react-router';
import { Field, FormAlert } from '../components/Form.jsx';
import { SectionError, SectionLoading } from '../components/QueryStatus.jsx';
import { SupportSheet } from '../components/SupportSheet.jsx';
import {
  WRITING_PROMPTS,
  defaultRecipient,
  emailLine,
  insertPrompt,
  isHeavyMemory,
  isUnlocked,
  opensLine,
  writtenLine,
} from '../features/letters/capsule.js';
import {
  letterKeys,
  useCancelLetter,
  useDeleteLetter,
  useLetter,
  useOpenLetter,
  useSaveLetter,
  useScheduleLetter,
} from '../features/letters/useLetters.js';
import { api, fieldErrors } from '../lib/api.js';
import { formatDateTime, formatTime, isoToZonedInput, relativeTime, zonedInputToIso } from '../lib/dates.js';
import { EnvelopeArt, letterStatus } from './LettersPage.jsx';
import { RoomHeader } from '../components/RoomHeader.jsx';

const DAY_MS = 24 * 60 * 60 * 1000;
const AUTOSAVE_MS = 5000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const formFromLetter = (letter, timeZone) => ({
  subject: letter.subject ?? '',
  body: letter.body ?? '',
  emailIt: Boolean(letter.recipientEmail),
  recipientEmail: letter.recipientEmail ?? '',
  deliverLocal: letter.deliverAt ? isoToZonedInput(letter.deliverAt, timeZone) : '',
});

const toBody = (form, timeZone) => ({
  subject: form.subject,
  body: form.body,
  // Switched off, the address stays in the form (switching back brings it back) but isn't saved.
  recipientEmail: (form.emailIt && form.recipientEmail.trim()) || null,
  deliverAt: form.deliverLocal ? zonedInputToIso(form.deliverLocal, timeZone) : null,
});

/** What any save needs: a well-formed email if one is given. */
function draftErrors(form) {
  const errors = {};
  if (form.emailIt && form.recipientEmail.trim() && !EMAIL.test(form.recipientEmail.trim())) {
    errors.recipientEmail = ['Enter a valid email address, or turn off email'];
  }
  if (form.subject.length > 200) errors.subject = ['Subject must be at most 200 characters'];
  return errors;
}

/** The same checks the API makes before a letter can be sealed, so mistakes show at once. */
function scheduleErrors(form, timeZone) {
  const errors = draftErrors(form);
  if (!form.body.trim()) errors.body = ['Write something before sealing the letter'];
  if (form.emailIt && !form.recipientEmail.trim()) errors.recipientEmail = ['Add the address to send it to, or turn off email'];
  if (!form.deliverLocal) errors.deliverAt = ['Pick the day it should open'];
  else if (new Date(zonedInputToIso(form.deliverLocal, timeZone)) <= new Date()) errors.deliverAt = ['Pick a time in the future'];
  return errors;
}

function saveText(status, lastSavedAt, errorMessage, now) {
  switch (status) {
    case 'dirty':
      return 'Not saved yet';
    case 'saving':
      return 'Saving…';
    case 'saved':
      if (!lastSavedAt) return 'Saves on its own as you write';
      return now - lastSavedAt < 60_000 ? 'Saved just now' : `Saved at ${formatTime(lastSavedAt)}`;
    case 'invalid':
      return 'Not saved: check the highlighted field';
    case 'gone':
      return 'This letter no longer exists';
    case 'error':
      return `Couldn't save (${errorMessage}), will retry`;
    default:
      return '';
  }
}

/** A two-step button for actions worth a second look (delete, unseal). */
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

function PromptChips({ onPick }) {
  return (
    <div className="prompt-chips" role="group" aria-label="Writing prompts">
      <p className="prompt-chips__label">Stuck? Start a paragraph with</p>
      <ul className="prompt-chips__list">
        {WRITING_PROMPTS.map((prompt) => (
          <li key={prompt}>
            <button type="button" className="prompt-chip" onClick={() => onPick(prompt)}>
              {prompt}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------- Writing (a draft, or a sealed letter opened to change) ----------

function LetterForm({ letter, user, settings, timeZone, onClose, focusBody }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isScheduled = letter.status === 'scheduled';
  const [form, setForm] = useState(() => formFromLetter(letter, timeZone));
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('saved');
  const [errorMessage, setErrorMessage] = useState('');
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [scheduledDirty, setScheduledDirty] = useState(false);
  const bodyRef = useRef(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(timer);
  }, []);

  const schedule = useScheduleLetter();
  const saveScheduled = useSaveLetter();
  const cancel = useCancelLetter();
  const remove = useDeleteLetter();
  const failure = [schedule, saveScheduled, cancel, remove].find((m) => m.isError)?.error;

  // Drafts save on their own, on the journal editor's pattern. A sealed letter being changed
  // does not: half an edit must never be what opens on its day, so it saves only on "Seal again".
  const autosave = !isScheduled;
  const formRef = useRef(form);
  formRef.current = form;
  const version = useRef(0); // bumps on every edit
  const savedVersion = useRef(0); // the edit count the server has
  const rejectedVersion = useRef(-1); // a version the server refused; don't resend it unchanged
  const saving = useRef(false);
  const done = useRef(false); // sealed or deleted: nothing more to save

  const draftMutation = useMutation({
    mutationFn: (body) => api(`/letters/${letter.id}`, { method: 'PATCH', body }),
  });

  const edit = (changes) => {
    setForm((prev) => ({ ...prev, ...changes }));
    if (autosave) {
      version.current += 1;
      setStatus('dirty');
    } else {
      setScheduledDirty(true);
    }
  };
  const update = (key) => (event) => edit({ [key]: event.target.value });
  // Turning email on fills in the usual address when the field is empty; it can still be changed.
  const toggleEmail = (event) => {
    const on = event.target.checked;
    edit({
      emailIt: on,
      ...(on && !form.recipientEmail.trim() && { recipientEmail: defaultRecipient(user, settings) ?? '' }),
    });
  };
  const emailConfirmed = Boolean(user?.emailVerifiedAt);

  const save = useCallback(async () => {
    if (!autosave || saving.current || done.current) return;
    const snapshotVersion = version.current;
    if (snapshotVersion === savedVersion.current || snapshotVersion === rejectedVersion.current) return;
    const snapshot = formRef.current;
    const clientErrors = draftErrors(snapshot);
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors);
      rejectedVersion.current = snapshotVersion;
      setStatus('invalid');
      return;
    }
    saving.current = true;
    setStatus('saving');
    try {
      const saved = await draftMutation.mutateAsync(toBody(snapshot, timeZone));
      queryClient.setQueryData(letterKeys.detail(saved.id), saved);
      queryClient.invalidateQueries({ queryKey: letterKeys.list });
      savedVersion.current = snapshotVersion;
      setErrors({});
      setLastSavedAt(new Date());
      setStatus(version.current === snapshotVersion ? 'saved' : 'dirty');
    } catch (error) {
      if (error.status === 400) {
        setErrors(fieldErrors(error));
        rejectedVersion.current = snapshotVersion;
        setStatus('invalid');
      } else if (error.status === 404) {
        setStatus('gone');
        savedVersion.current = Infinity;
      } else if (error.status === 409) {
        done.current = true; // sealed elsewhere; the page reloads it
        queryClient.invalidateQueries({ queryKey: letterKeys.detail(letter.id) });
      } else if (error.status !== 401) {
        setErrorMessage(error.status === 0 ? "can't reach the server" : error.message.replace(/\.$/, ''));
        setStatus('error');
      }
    } finally {
      saving.current = false;
    }
  }, [autosave, draftMutation, letter.id, queryClient, timeZone]);

  const saveRef = useRef(save);
  saveRef.current = save;

  useEffect(() => {
    if (!autosave) return undefined;
    const timer = setInterval(() => saveRef.current(), AUTOSAVE_MS);
    return () => clearInterval(timer);
  }, [autosave]);

  // Leaving: flush unsaved changes. keepalive lets the request finish even if the tab is closing.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    const pending = () =>
      !done.current && version.current !== savedVersion.current && version.current !== rejectedVersion.current;
    const flush = () => {
      if (!autosave || !pending()) return;
      const snapshot = formRef.current;
      if (Object.keys(draftErrors(snapshot)).length) return;
      const flushVersion = version.current;
      // Only count it as saved once the server says so: pagehide also fires when a phone switches
      // apps and the page is later restored, and a failed flush must leave autosave something to retry.
      api(`/letters/${letter.id}`, { method: 'PATCH', body: toBody(snapshot, timeZone), keepalive: true })
        .then((saved) => {
          savedVersion.current = Math.max(savedVersion.current, flushVersion);
          queryClient.setQueryData(letterKeys.detail(saved.id), saved);
          queryClient.invalidateQueries({ queryKey: letterKeys.list });
          if (mounted.current) {
            setLastSavedAt(new Date());
            setStatus(version.current === flushVersion ? 'saved' : 'dirty');
          }
        })
        .catch(() => {});
    };
    const warnIfUnsaved = (event) => {
      if (pending() || saving.current) event.preventDefault();
    };
    const onPageHide = () => flush();
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', warnIfUnsaved);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', warnIfUnsaved);
      mounted.current = false;
      // Wait a tick: React's dev-mode double mount also runs this cleanup, and the editor isn't
      // really gone then. Only flush if it still isn't mounted.
      setTimeout(() => {
        if (!mounted.current) flush();
      }, 0);
    };
  }, [autosave, letter.id, queryClient, timeZone]);

  // Ctrl/Cmd+S saves now instead of opening the browser's save dialog.
  useEffect(() => {
    if (!autosave) return undefined;
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [autosave]);

  // Starting from a preset: the cursor goes to the end of the opening line, ready to write.
  useEffect(() => {
    if (!focusBody || !bodyRef.current) return;
    const el = bodyRef.current;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, [focusBody]);

  // A scheduled letter being changed: warn before a closed tab loses it.
  useEffect(() => {
    if (autosave) return undefined;
    const warn = (event) => {
      if (scheduledDirty) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [autosave, scheduledDirty]);

  // Where the caret last was in the letter, so a prompt picked by mouse or keyboard lands there.
  const caretRef = useRef(null);
  const pendingCaret = useRef(null);
  const pickPrompt = (prompt) => {
    const caret = Math.min(caretRef.current ?? form.body.length, form.body.length);
    const next = insertPrompt(form.body, prompt, caret);
    pendingCaret.current = next.caret;
    edit({ body: next.body });
  };
  // Back into the letter in the same commit, so the next key typed goes there and never
  // presses the chip again.
  useLayoutEffect(() => {
    const caret = pendingCaret.current;
    const el = bodyRef.current;
    if (caret == null || !el) return;
    pendingCaret.current = null;
    el.focus();
    el.setSelectionRange(caret, caret);
    caretRef.current = caret;
  }, [form.body]);

  const onSeal = () => {
    const problems = scheduleErrors(form, timeZone);
    setErrors(problems);
    if (Object.keys(problems).length) return;
    if (isScheduled) {
      saveScheduled.mutate(
        { id: letter.id, ...toBody(form, timeZone) },
        {
          onSuccess: () => {
            setScheduledDirty(false);
            onClose?.();
          },
          onError: (error) => setErrors(fieldErrors(error)),
        },
      );
      return;
    }
    done.current = true; // the seal carries the newest words; autosave stands down
    schedule.mutate(
      { id: letter.id, ...toBody(form, timeZone) },
      {
        onSuccess: () => {
          savedVersion.current = version.current;
        },
        onError: (error) => {
          done.current = false;
          setErrors(fieldErrors(error));
        },
      },
    );
  };

  const deliverIso = form.deliverLocal ? zonedInputToIso(form.deliverLocal, timeZone) : null;
  const sealsImmediately = deliverIso && new Date(deliverIso) > new Date() && new Date(deliverIso) - new Date() < DAY_MS;
  const busy = schedule.isPending || saveScheduled.isPending;
  const canSaveNow = status === 'dirty' || status === 'error';

  return (
    <form className="letter-form" onSubmit={(event) => event.preventDefault()} noValidate>
      {autosave ? (
        <div className="letter-form__status">
          <p className={`save-status save-status--${status}`} role="status" aria-live="polite">
            <span className="save-status__dot" aria-hidden="true" />
            {saveText(status, lastSavedAt, errorMessage, now)}
          </p>
          {canSaveNow ? (
            <button type="button" className="btn btn--secondary btn--small" onClick={() => saveRef.current()}>
              Save now
            </button>
          ) : null}
        </div>
      ) : null}
      {failure && !failure.issues?.length ? <FormAlert>{failure.message}</FormAlert> : null}
      {status === 'gone' ? <FormAlert>This letter was deleted, so changes here can't be saved.</FormAlert> : null}

      <div className="letter-form__meta">
        <Field label="Subject" errors={errors.subject}>
          {(props) => (
            <input {...props} className="input" value={form.subject} onChange={update('subject')} maxLength={200} />
          )}
        </Field>
        <Field
          label="Opens on"
          errors={errors.deliverAt}
          hint={
            sealsImmediately
              ? 'Less than 24 hours away, so it locks as soon as you seal it.'
              : `Your time zone: ${timeZone}. You can change it until 24 hours before.`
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
        <div className="letter-form__email">
          <label className="switch-row">
            <input type="checkbox" role="switch" className="switch" checked={form.emailIt} onChange={toggleEmail} />
            <span className="switch-row__text">
              <span className="switch-row__label">Email it to me</span>
              <span className="field__hint">
                {form.emailIt
                  ? 'A copy arrives by email on its day.'
                  : emailConfirmed
                    ? 'It opens here in the tower on its day.'
                    : 'It opens here in the tower. Confirm your email in Settings to also get it by mail.'}
              </span>
            </span>
          </label>
          {form.emailIt ? (
            <Field label="Send it to" errors={errors.recipientEmail}>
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
          ) : null}
        </div>
      </div>

      <PromptChips onPick={pickPrompt} />

      <Field label="Letter" errors={errors.body}>
        {(props) => (
          <textarea
            {...props}
            ref={bodyRef}
            className="input letter-form__body"
            value={form.body}
            onChange={update('body')}
            onSelect={(event) => {
              caretRef.current = event.target.selectionStart;
            }}
            rows={16}
            placeholder="Dear me,"
          />
        )}
      </Field>

      <div className="letter-form__actions">
        <button type="button" className="btn btn--primary" onClick={onSeal} disabled={busy || status === 'gone'}>
          {busy ? 'Sealing…' : isScheduled ? 'Seal it again' : 'Seal the letter'}
        </button>
        {isScheduled ? (
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={busy}>
            Close without changes
          </button>
        ) : null}
        <span className="letter-form__spacer" />
        {isScheduled ? (
          <ConfirmButton
            label="Unseal"
            question="Turn it back into a draft? It won't open on its day until you seal it again."
            confirmLabel="Unseal it"
            onConfirm={() => cancel.mutate(letter.id, { onSuccess: () => setScheduledDirty(false) })}
            pending={cancel.isPending}
          />
        ) : (
          <ConfirmButton
            label="Delete letter"
            question="Delete this letter for good? This can't be undone."
            confirmLabel="Delete letter"
            onConfirm={() => {
              done.current = true;
              remove.mutate(letter.id, {
                onSuccess: () => navigate('/letters', { replace: true }),
                onError: () => {
                  done.current = false;
                },
              });
            }}
            pending={remove.isPending}
          />
        )}
      </div>
    </form>
  );
}

// ---------- Sealed ----------

function SealedLetter({ letter, timeZone, onOpen }) {
  const cancel = useCancelLetter();
  const editable = letter.phase === 'scheduled';
  return (
    <div className="envelope">
      <EnvelopeArt state="sealed" size="large" />
      <p className="envelope__label">Sealed. It {opensLine(letter.deliverAt)}.</p>
      <p className="envelope__date">
        <time dateTime={letter.deliverAt}>{formatDateTime(letter.deliverAt, timeZone)}</time>
      </p>
      {letter.recipientEmail ? (
        <dl className="envelope__facts">
          <div>
            <dt>Email</dt>
            <dd>A copy goes to {letter.recipientEmail} on its day.</dd>
          </div>
        </dl>
      ) : null}
      <p className="envelope__note">
        {editable
          ? `You can still open it to make changes until ${formatDateTime(letter.lockAt, timeZone, { short: true })}.`
          : "It's locked now. Letters can't be changed in the last 24 hours before they open."}
      </p>
      {cancel.isError ? <FormAlert>{cancel.error.message}</FormAlert> : null}
      <div className="panel__actions envelope__actions">
        {editable ? (
          <button type="button" className="btn btn--primary" onClick={onOpen}>
            Make changes
          </button>
        ) : null}
        <ConfirmButton
          label="Unseal"
          question={
            editable
              ? "Turn it back into a draft? It won't open on its day until you seal it again."
              : 'Turn it back into a draft? This unseals it, so you can read and change it again.'
          }
          confirmLabel="Unseal it"
          onConfirm={() => cancel.mutate(letter.id)}
          pending={cancel.isPending}
        />
      </div>
    </div>
  );
}

// ---------- Ready to open ----------

function ReadyLetter({ letter, ownEmail, onOpened }) {
  const open = useOpenLetter();
  const emailed = emailLine(letter, ownEmail);
  return (
    <div className="envelope envelope--ready">
      <EnvelopeArt state="ready" size="large" />
      <p className="envelope__label">{letter.subject || 'A letter from past you'}</p>
      <p className="envelope__date">Written {relativeTime(letter.createdAt)}</p>
      <p className="envelope__note">Its day has come. Open it whenever you're ready.</p>
      {emailed ? <p className="envelope__email">{emailed}</p> : null}
      {open.isError ? <FormAlert>Couldn't open it. {open.error.message}</FormAlert> : null}
      <div className="panel__actions envelope__actions">
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => open.mutate(letter.id, { onSuccess: onOpened })}
          disabled={open.isPending}
        >
          {open.isPending ? 'Opening…' : 'Break the seal'}
        </button>
      </div>
    </div>
  );
}

// ---------- Opened ----------

function OpenedLetter({ letter, ownEmail, unfold, onFindSupport }) {
  const navigate = useNavigate();
  const remove = useDeleteLetter();
  const headingRef = useRef(null);

  // Just opened: take focus to the letter so it is read next, not the button that has gone.
  useEffect(() => {
    if (unfold) headingRef.current?.focus();
  }, [unfold]);

  return (
    <div className={`letter-reveal${unfold ? ' letter-reveal--unfold' : ''}`}>
      {unfold ? (
        <span className="broken-seal" aria-hidden="true">
          <span className="broken-seal__half broken-seal__half--left" />
          <span className="broken-seal__half broken-seal__half--right" />
        </span>
      ) : null}
      <article className="opened-letter" aria-labelledby="opened-letter-title">
        <p className="opened-letter__meta">{writtenLine(letter)}</p>
        {emailLine(letter, ownEmail) ? <p className="opened-letter__email">{emailLine(letter, ownEmail)}</p> : null}
        <h2 id="opened-letter-title" className="opened-letter__subject" ref={headingRef} tabIndex={-1}>
          {letter.subject || 'Untitled letter'}
        </h2>
        <div className="opened-letter__body">{letter.body}</div>
        {isHeavyMemory(letter) ? (
          <div className="opened-letter__support">
            <p>That week was a heavy one. If some of it is still with you, you don't have to carry it alone.</p>
            <button type="button" className="btn btn--secondary btn--small" onClick={onFindSupport}>
              Find support
            </button>
          </div>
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
    </div>
  );
}

// ---------- Page ----------

export function LetterEditorPage() {
  const { letterId } = useParams();
  const location = useLocation();
  const { user, settings } = useOutletContext();
  const timeZone = settings?.timezone ?? 'UTC';
  const letter = useLetter(letterId);
  const [editing, setEditing] = useState(false);
  const [justOpened, setJustOpened] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);

  // A newly sealed or unsealed letter changes view; leave edit mode when its status changes.
  const status = letter.data?.status;
  useEffect(() => setEditing(false), [status]);

  if (letter.isPending) {
    return (
      <section className="page">
        <RoomHeader place="attic" here="A letter" />
        <SectionLoading label="Opening letter" />
      </section>
    );
  }
  if (letter.isError) {
    return (
      <section className="page">
        <RoomHeader place="attic" here="A letter" />
        {letter.error.status === 404 ? (
          <div className="empty">
            <p className="empty__label">Letter not found</p>
            <p className="empty__text">It may have been deleted.</p>
            <Link to="/letters" className="btn btn--secondary btn--small empty__action">
              Back to the time capsule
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
  const writable = data.phase === 'draft' || (data.phase === 'scheduled' && editing);
  const unlocked = isUnlocked(data);

  let view;
  if (writable) {
    view = (
      <LetterForm
        key={`${data.id}-${data.status}-${editing}`}
        letter={data}
        user={user}
        settings={settings}
        timeZone={timeZone}
        onClose={() => setEditing(false)}
        focusBody={Boolean(location.state?.justCreated) || editing}
      />
    );
  } else if (unlocked && !data.openedAt) {
    view = <ReadyLetter letter={data} ownEmail={user?.email} onOpened={() => setJustOpened(true)} />;
  } else if (unlocked) {
    view = (
      <OpenedLetter
        letter={data}
        ownEmail={user?.email}
        unfold={justOpened}
        onFindSupport={() => setSupportOpen(true)}
      />
    );
  } else {
    view = <SealedLetter letter={data} timeZone={timeZone} onOpen={() => setEditing(true)} />;
  }

  return (
    <section className="page page--letter">
      <div className="editor-bar">
        <RoomHeader place="attic" here="A letter">
          <span className={`letter-status letter-status--${info.tone}`}>{info.label}</span>
        </RoomHeader>
      </div>

      <header className="page__header">
        <p className="page__eyebrow">{writable ? 'A letter to future you' : 'The tower'}</p>
        <h1 className="page__title">
          {unlocked ? (data.openedAt ? 'A letter from past you' : 'Ready to open') : data.subject || 'Untitled letter'}
        </h1>
      </header>

      <p className="visually-hidden" role="status" aria-live="polite">
        {justOpened ? 'The seal is broken. The letter is open.' : ''}
      </p>

      {view}

      <SupportSheet open={supportOpen} onClose={() => setSupportOpen(false)} supportContact={settings?.supportContact} />
    </section>
  );
}
