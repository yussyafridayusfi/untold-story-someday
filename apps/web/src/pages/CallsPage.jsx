import { useEffect, useRef, useState } from 'react';
import { useOutletContext } from 'react-router';
import { Field, FormAlert } from '../components/Form.jsx';
import { SectionError, SectionLoading } from '../components/QueryStatus.jsx';
import { SupportSheet } from '../components/SupportSheet.jsx';
import { callSteps, formatCallTime, treasureField } from '../features/calls/calls.js';
import { DEFAULT_CATEGORY, VOICEMAIL_CATEGORIES, shelvesOf } from '../features/calls/categories.js';
import { parseDriveLink } from '../features/calls/drive.js';
import { useAddCall, useCalls, useOpenCall, useRemoveCall, useResetCalls } from '../features/calls/useCalls.js';
import { fieldErrors } from '../lib/api.js';
import { RoomHeader } from '../components/RoomHeader.jsx';

// How long the lid takes to lift before the call comes in (none under reduced motion).
const LIFT_MS = 650;

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** A pixel treasure chest. The lid lifts when it opens; a warm glow shows inside an open one. */
function ChestArt() {
  return (
    <svg className="chest-art" viewBox="0 -3 16 17" aria-hidden="true" shapeRendering="crispEdges">
      <rect className="chest-art__glow" x="2" y="5" width="12" height="2" />
      <g className="chest-art__base">
        <rect className="chest-art__wood" x="1" y="6" width="14" height="7" />
        <rect className="chest-art__plank" x="2" y="7" width="12" height="2" />
        <rect className="chest-art__plank" x="2" y="10" width="12" height="2" />
        <rect className="chest-art__band" x="3" y="6" width="1" height="7" />
        <rect className="chest-art__band" x="12" y="6" width="1" height="7" />
        <rect className="chest-art__lock" x="7" y="6" width="2" height="3" />
      </g>
      <g className="chest-art__lid">
        <rect className="chest-art__wood" x="2" y="1" width="12" height="1" />
        <rect className="chest-art__wood" x="1" y="2" width="14" height="4" />
        <rect className="chest-art__plank" x="2" y="3" width="12" height="2" />
        <rect className="chest-art__band" x="3" y="1" width="1" height="5" />
        <rect className="chest-art__band" x="12" y="1" width="1" height="5" />
        <rect className="chest-art__lock" x="7" y="4" width="2" height="2" />
      </g>
    </svg>
  );
}

/** A pixel silhouette for whoever is calling. */
function CallerAvatar() {
  return (
    <svg className="caller-avatar" viewBox="0 0 12 12" aria-hidden="true" shapeRendering="crispEdges">
      <path d="M4 1h4v1h1v4H8v1H4V6H3V2h1zM3 8h6v1h1v1h1v2H1v-2h1V9h1z" fill="currentColor" />
    </svg>
  );
}

function Chest({ call, lifting, sparkle, onOpen }) {
  const recorded = call.playable;
  const open = call.opened || lifting;
  let label;
  if (!recorded) label = `${call.topic}. Still being recorded.`;
  else if (call.opened) label = `${call.topic}, from ${call.caller}. Play it again.`;
  else label = `Closed chest: ${call.topic}. Open it.`;

  return (
    <li>
      <button
        type="button"
        className={`chest${open ? ' chest--open' : ''}${lifting ? ' chest--lifting' : ''}${recorded ? '' : ' chest--waiting'}`}
        aria-label={label}
        aria-disabled={recorded ? undefined : 'true'}
        onClick={() => recorded && onOpen(call)}
      >
        <span className="chest__art">
          <ChestArt />
          {lifting && sparkle ? (
            <span className="chest__sparkles" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </span>
          ) : null}
        </span>
        <span className="chest__topic">{call.topic}</span>
        {!recorded ? (
          <span className="chest__note">Still being recorded</span>
        ) : call.opened ? (
          <span className="chest__note">
            {call.caller} · <span className="chest__again">Play again</span>
          </span>
        ) : null}
        {call.own ? <span className="chest__own">Yours</span> : null}
      </button>
    </li>
  );
}

/** The phone screen: a voicemail waiting, then playing it. Audio starts only after Listen. */
function CallScreen({ call, onAnswer, onClose }) {
  const dialogRef = useRef(null);
  const audioRef = useRef(null);
  const [stage, setStage] = useState('incoming'); // incoming | live | ended
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const current = call.steps[step];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const hangUp = () => {
    audioRef.current?.pause();
    dialogRef.current?.close();
  };

  const play = () => {
    // A blocked play() (autoplay rules) just leaves the call paused; a broken file fires 'error' instead.
    audioRef.current?.play().catch(() => setPlaying(false));
  };

  const answer = () => {
    setStage('live');
    onAnswer(call.key);
    if (current?.kind === 'audio') play();
  };

  const statusLine = {
    incoming: 'A recorded message',
    live: current?.kind === 'embed' ? 'Playing through Google Drive' : !current ? 'This recording can’t be played' : playing ? 'Playing' : 'Paused',
    ended: 'That’s the whole message',
  }[stage];

  return (
    <dialog
      ref={dialogRef}
      className={`call-screen call-screen--${stage}`}
      aria-labelledby="call-screen-title"
      onClose={onClose}
    >
      <div className="call-screen__avatar">
        <span className="call-screen__pulse" aria-hidden="true" />
        <CallerAvatar />
      </div>
      <h2 id="call-screen-title" className="call-screen__caller">
        {stage === 'incoming' ? `A voicemail from ${call.caller}` : call.caller}
      </h2>
      <p className="call-screen__title">{call.title}</p>
      <p className="call-screen__status" role="status">
        {statusLine}
        {stage === 'live' && current?.kind === 'audio' ? ` · ${formatCallTime(time)}` : null}
      </p>

      {current?.kind === 'audio' ? (
        <audio
          ref={audioRef}
          src={current.url}
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
          onDurationChange={(e) => setDuration(e.currentTarget.duration)}
          onEnded={() => setStage('ended')}
          // Our player couldn't use the file: try the next way (Drive's own player), if there is one.
          onError={() => {
            setPlaying(false);
            setStep((s) => s + 1);
          }}
        />
      ) : null}

      {stage === 'live' && current?.kind === 'audio' ? (
        <div className="call-screen__player">
          <input
            type="range"
            className="call-screen__progress"
            min="0"
            max={Number.isFinite(duration) && duration > 0 ? Math.floor(duration) : 0}
            step="1"
            value={Math.floor(time)}
            aria-label="Position in the voicemail"
            aria-valuetext={`${formatCallTime(time)} of ${formatCallTime(duration)}`}
            onChange={(e) => {
              if (audioRef.current) audioRef.current.currentTime = Number(e.target.value);
            }}
          />
          <button
            type="button"
            className="btn btn--secondary btn--small"
            onClick={() => (playing ? audioRef.current?.pause() : play())}
          >
            {playing ? 'Pause' : 'Play'}
          </button>
        </div>
      ) : null}

      {stage === 'live' && current?.kind === 'embed' ? (
        <div className="call-screen__embed">
          <iframe src={current.url} title={`${call.title}, in Google Drive's player`} allow="autoplay" />
          <p className="call-screen__hint">
            If nothing plays, this recording can’t be played here. Check it’s shared as “Anyone with the link”.
          </p>
        </div>
      ) : null}

      {stage === 'live' && !current ? (
        <p className="call-screen__hint">This recording can’t be played. Check it’s shared as “Anyone with the link”.</p>
      ) : null}

      <div className="call-screen__actions">
        {stage === 'incoming' ? (
          <>
            {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
            <button type="button" className="btn call-btn call-btn--answer" onClick={answer} autoFocus>
              Listen
            </button>
            <button type="button" className="btn btn--ghost" onClick={hangUp}>
              Not now
            </button>
          </>
        ) : (
          <button type="button" className="btn call-btn call-btn--end" onClick={hangUp}>
            {stage === 'ended' ? 'Back to the chests' : 'Stop'}
          </button>
        )}
      </div>
    </dialog>
  );
}

const EMPTY_VOICEMAIL = { title: '', callerName: '', driveLink: '', category: DEFAULT_CATEGORY };

/** The form inside the "Leave a voicemail" pop-up. `onAdded(saved)` runs once it's saved. */
function LeaveVoicemailForm({ onAdded, onCancel }) {
  const add = useAddCall();
  const [values, setValues] = useState(EMPTY_VOICEMAIL);
  const [linkTouched, setLinkTouched] = useState(false);

  const serverErrors = fieldErrors(add.error);
  const linkError =
    linkTouched && values.driveLink.trim() && !parseDriveLink(values.driveLink) ? ['Paste a Google Drive share link'] : null;
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    add.mutate(values, {
      onSuccess: (saved) => {
        setValues(EMPTY_VOICEMAIL);
        setLinkTouched(false);
        onAdded(saved);
      },
    });
  };

  return (
    <form className="voicemail-sheet__form" onSubmit={submit} noValidate>
      <div className="voicemail-sheet__body">
        {add.isError && !add.error.issues?.length ? <FormAlert>{add.error.message}</FormAlert> : null}
        <Field label="Title" errors={serverErrors.title} hint="Up to 60 characters">
          {(props) => <input {...props} className="input" value={values.title} onChange={set('title')} maxLength={60} required />}
        </Field>
        <Field label="Who is calling?" errors={serverErrors.callerName} hint="Mum, Future me, a friend… up to 30 characters">
          {(props) => (
            <input {...props} className="input" value={values.callerName} onChange={set('callerName')} maxLength={30} required />
          )}
        </Field>
        <Field
          label="Google Drive link"
          errors={linkError ?? serverErrors.driveLink}
          hint="In Drive, choose Share, set it to “Anyone with the link”, then copy the link."
        >
          {(props) => (
            <input
              {...props}
              className="input"
              type="url"
              inputMode="url"
              placeholder="https://drive.google.com/file/d/…"
              value={values.driveLink}
              onChange={set('driveLink')}
              onBlur={() => setLinkTouched(true)}
              required
            />
          )}
        </Field>
        <Field label="Category" errors={serverErrors.category} hint="Which shelf of chests it sits on">
          {(props) => (
            <select {...props} className="input" value={values.category} onChange={set('category')}>
              {VOICEMAIL_CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>
      <div className="voicemail-sheet__footer">
        <button type="submit" className="btn btn--primary" disabled={add.isPending}>
          {add.isPending ? 'Adding…' : 'Add this voicemail'}
        </button>
        <button type="button" className="btn btn--ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/**
 * The "Leave a voicemail" pop-up: a modal dialog (a bottom sheet on phones). Escape or Cancel close it,
 * and focus goes back to the button that opened it.
 */
function LeaveVoicemailSheet({ open, onClose, onAdded }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={dialogRef} className="voicemail-sheet" aria-labelledby="voicemail-sheet-title" onClose={onClose}>
      <header className="voicemail-sheet__header">
        <p className="page__eyebrow">The phone booth</p>
        <h2 id="voicemail-sheet-title" className="voicemail-sheet__title">
          Leave a voicemail
        </h2>
        <p className="voicemail-sheet__intro">
          A voice note from someone you love, or one you recorded for yourself. It stays in your Google Drive; only the
          link is saved here.
        </p>
      </header>
      {/* A fresh form each time it opens. */}
      {open ? <LeaveVoicemailForm onAdded={onAdded} onCancel={onClose} /> : null}
    </dialog>
  );
}

function OwnCallItem({ call }) {
  const remove = useRemoveCall();
  const [asking, setAsking] = useState(false);
  return (
    <li className="own-calls__item">
      <span className="own-calls__name">
        {call.title} <span className="own-calls__caller">from {call.callerName}</span>
      </span>
      {asking ? (
        <span className="own-calls__confirm" role="group" aria-label={`Remove ${call.title}`}>
          <button type="button" className="btn btn--danger btn--small" onClick={() => remove.mutate(call.id)} disabled={remove.isPending}>
            {remove.isPending ? 'Removing…' : 'Remove it'}
          </button>
          {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
          <button type="button" className="btn btn--ghost btn--small" onClick={() => setAsking(false)} autoFocus>
            Keep it
          </button>
        </span>
      ) : (
        <button type="button" className="btn btn--ghost btn--small" onClick={() => setAsking(true)}>
          Remove
        </button>
      )}
      {remove.isError ? <FormAlert>{remove.error.message}</FormAlert> : null}
    </li>
  );
}

function ResetTreasures() {
  const reset = useResetCalls();
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="btn btn--ghost btn--small" onClick={() => setAsking(true)}>
        Close all the chests
      </button>
    );
  }
  return (
    <div className="confirm" role="group" aria-label="Close all the chests">
      <p>Close all the chests again?</p>
      <div className="panel__actions">
        <button
          type="button"
          className="btn btn--primary btn--small"
          onClick={() => reset.mutate(undefined, { onSuccess: () => setAsking(false) })}
          disabled={reset.isPending}
        >
          {reset.isPending ? 'Closing…' : 'Close them'}
        </button>
        {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
        <button type="button" className="btn btn--ghost btn--small" onClick={() => setAsking(false)} autoFocus>
          Keep them open
        </button>
      </div>
      {reset.isError ? <FormAlert>{reset.error.message}</FormAlert> : null}
    </div>
  );
}

export function CallsPage() {
  const { settings } = useOutletContext();
  const calls = useCalls();
  const openCall = useOpenCall();
  const [active, setActive] = useState(null);
  const [lifting, setLifting] = useState(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [added, setAdded] = useState('');
  const liftTimer = useRef(null);

  useEffect(() => () => clearTimeout(liftTimer.current), []);

  // Recordings played this visit, so a chest picks a different voice next time while it can.
  const played = useRef([]);

  const recordings = calls.data?.recordings?.files ?? [];
  const field = calls.data ? treasureField({ own: calls.data.calls, opened: calls.data.opened, recordings }) : [];
  const anyOpened = field.some((c) => c.opened);
  const shelves = shelvesOf(field);
  const canAdd = calls.data ? calls.data.calls.length < calls.data.limit : false;

  const leaveButton = (
    <button
      type="button"
      className="btn btn--primary"
      onClick={() => {
        setAdded('');
        setLeaving(true);
      }}
      disabled={!canAdd}
    >
      Leave a voicemail
    </button>
  );

  const open = (chest) => {
    if (active || lifting) return;
    const steps = callSteps(chest, recordings, played.current);
    if (!steps.length) return;
    if (steps[0].fileId) played.current = [...played.current, steps[0].fileId];
    const call = { ...chest, steps };
    if (chest.opened || prefersReducedMotion()) {
      setActive(call);
      return;
    }
    setLifting(chest.key);
    liftTimer.current = setTimeout(() => {
      setLifting(null);
      setActive(call);
    }, LIFT_MS);
  };

  return (
    <section className="page page--calls">
      <RoomHeader place="phone" />
      <header className="page__header">
        <p className="page__eyebrow">The treasure field</p>
        <h1 className="page__title">Voicemails you may need</h1>
        <p className="page__intro">
          Each chest holds a short voice message, as if a kind stranger picked up the phone. They’re recordings, not
          a live line, so nobody hears you.
        </p>
      </header>

      <div className="calls-support">
        <p>Need a real person right now?</p>
        <button type="button" className="btn btn--secondary btn--small" onClick={() => setSupportOpen(true)}>
          Find support
        </button>
      </div>

      {calls.isPending ? (
        <SectionLoading label="Loading the chests" />
      ) : calls.isError ? (
        <SectionError error={calls.error} onRetry={calls.refetch} what="the chests" />
      ) : (
        <>
          <div className="voicemail-actions">
            {leaveButton}
            {!canAdd ? (
              <p className="own-calls__full">
                You’ve added {calls.data.limit} voicemails, the most there’s room for. Remove one to add another.
              </p>
            ) : null}
          </div>
          <p className="voicemail-actions__added" role="status">
            {added}
          </p>

          {shelves.map(({ category, chests }) => (
            <section key={category.key} className="voicemail-shelf" aria-labelledby={`shelf-${category.key}`}>
              <h2 id={`shelf-${category.key}`} className="voicemail-shelf__title">
                {category.label}
              </h2>
              {category.hint ? <p className="voicemail-shelf__hint">{category.hint}</p> : null}
              <ul className="treasure-field">
                {chests.map((call) => (
                  <Chest
                    key={call.key}
                    call={call}
                    lifting={lifting === call.key}
                    sparkle={settings?.celebrationsEnabled !== false}
                    onOpen={open}
                  />
                ))}
              </ul>
            </section>
          ))}

          {calls.data.calls.length ? (
            <section className="own-calls" aria-labelledby="own-calls-title">
              <h2 id="own-calls-title" className="section-title">
                Your voicemails
              </h2>
              <ul className="own-calls__list" aria-label="Your voicemails">
                {calls.data.calls.map((call) => (
                  <OwnCallItem key={call.id} call={call} />
                ))}
              </ul>
            </section>
          ) : null}

          <div className="voicemail-actions voicemail-actions--end">
            {leaveButton}
            {anyOpened ? <ResetTreasures /> : null}
          </div>

          <LeaveVoicemailSheet
            open={leaving}
            onClose={() => setLeaving(false)}
            onAdded={(saved) => {
              setLeaving(false);
              setAdded(`“${saved.title}” is waiting in a new chest.`);
            }}
          />
        </>
      )}

      {active ? (
        <CallScreen
          key={active.key}
          call={active}
          onAnswer={(key) => openCall.mutate(key)}
          onClose={() => setActive(null)}
        />
      ) : null}
      <SupportSheet open={supportOpen} onClose={() => setSupportOpen(false)} supportContact={settings?.supportContact} />
    </section>
  );
}
