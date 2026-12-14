import { useEffect, useRef, useState } from 'react';
import { useOutletContext } from 'react-router';
import { Field, FormAlert } from '../components/Form.jsx';
import { FormSheet } from '../components/FormSheet.jsx';
import { SectionError, SectionLoading } from '../components/QueryStatus.jsx';
import { RoomHeader } from '../components/RoomHeader.jsx';
import { SupportSheet } from '../components/SupportSheet.jsx';
import { notesShown, pickNote, useAddNote, useJar, useRemoveNote } from '../features/jar/useJar.js';
import { personaOf } from '../features/profile/personas.js';
import { fieldErrors } from '../lib/api.js';

// Picking a note, step by step: a hand reaches into the jar, lifts a folded note out, and the note
// unfolds. Under reduced motion the note simply appears.
const STEP_MS = { reaching: 650, lifting: 650, unfolding: 450 };
const NOTE_COLOURS = ['#f6d7a7', '#f3c6c6', '#cfe3c1', '#c9dcef', '#e6d3f0', '#f8e7b0'];

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The glass jar, drawn in pixels, with one folded note for each note inside (up to a jar-full). */
function JarArt({ count }) {
  // Notes stack from the bottom up, six to a row, each a little tilted by its place.
  const notes = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / 6);
    const col = i % 6;
    return { x: 6 + col * 3.4 + (row % 2) * 1.5, y: 34 - row * 3.2, tilt: ((i * 37) % 3) - 1, colour: NOTE_COLOURS[i % NOTE_COLOURS.length] };
  });
  return (
    <svg className="jar-art" viewBox="0 0 32 40" aria-hidden="true" shapeRendering="crispEdges">
      {/* Lid */}
      <rect x="8" y="2" width="16" height="4" fill="#8a5a32" />
      <rect x="8" y="2" width="16" height="1" fill="#a8693a" />
      <rect x="9" y="6" width="14" height="2" fill="#5a3b22" />
      {/* Glass */}
      <path className="jar-art__glass" d="M7 8h18v2h2v2h1v24h-1v2h-2v1H7v-1H5v-2H4V12h1v-2h2z" />
      {notes.map((n, i) => (
        <g key={i} transform={`rotate(${n.tilt * 8} ${n.x + 1.5} ${n.y + 1})`}>
          <rect x={n.x} y={n.y} width="3" height="2" fill={n.colour} />
          <rect x={n.x} y={n.y + 1} width="3" height="0.4" fill="#00000022" />
        </g>
      ))}
      <path className="jar-art__shine" d="M7 13h1v14H7zM9 11h1v2H9z" />
      <path className="jar-art__edge" d="M7 8h18v1H7zM4 12h1v24H4zM27 12h1v24h-1zM7 38h18v1H7z" />
    </svg>
  );
}

/** A pixel hand reaching down, in the person's own skin tone, holding a folded note once it has one. */
function HandArt({ skin, holding }) {
  return (
    <svg className="jar-hand" viewBox="0 0 12 22" aria-hidden="true" shapeRendering="crispEdges">
      <rect x="3" y="0" width="6" height="9" fill="#6fa8dc" />
      <rect x="3" y="8" width="6" height="1" fill="#4f86b8" />
      <path d="M3 9h6v6h1v3H9v2H3v-2H2v-3h1z" fill={skin} />
      <path d="M3 9h1v6H3zM2 15h1v3H2zM9 15h1v3H9zM3 18h1v2H3zM8 18h1v2H8zM4 20h4v1H4z" fill="#00000033" />
      {holding ? <rect className="jar-hand__note" x="4" y="18" width="4" height="3" fill="#f6d7a7" /> : null}
    </svg>
  );
}

function NoteCard({ note, cardRef, onAnother, onPutBack, busy }) {
  return (
    <figure className="jar-note" ref={cardRef} tabIndex={-1} aria-labelledby="jar-note-body">
      {note.mine ? <span className="jar-note__mine">One of yours</span> : null}
      <blockquote id="jar-note-body" className="jar-note__body">
        {note.body}
      </blockquote>
      {note.source ? <figcaption className="jar-note__source">Source: {note.source}</figcaption> : null}
      <div className="jar-note__actions">
        <button type="button" className="btn btn--primary" onClick={onAnother} disabled={busy}>
          Pick another
        </button>
        <button type="button" className="btn btn--ghost" onClick={onPutBack} disabled={busy}>
          Put it back
        </button>
      </div>
    </figure>
  );
}

const EMPTY_NOTE = { body: '', source: '' };

/** The form inside the "Add a note of your own" pop-up. `onAdded` runs once it's saved. */
function AddNoteForm({ onAdded, onCancel }) {
  const add = useAddNote();
  const [values, setValues] = useState(EMPTY_NOTE);
  const serverErrors = fieldErrors(add.error);
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    add.mutate(values, { onSuccess: onAdded });
  };

  return (
    <form className="form-sheet__form" onSubmit={submit} noValidate>
      <div className="form-sheet__body">
        {add.isError && !add.error.issues?.length ? <FormAlert>{add.error.message}</FormAlert> : null}
        <Field label="Your note" errors={serverErrors.body} hint={`${400 - values.body.length} characters left`}>
          {(props) => (
            <textarea {...props} className="input" rows={3} value={values.body} onChange={set('body')} maxLength={400} required />
          )}
        </Field>
        <Field label="Where it’s from (optional)" errors={serverErrors.source} hint="A book, a person, a day you remember…">
          {(props) => <input {...props} className="input" value={values.source} onChange={set('source')} maxLength={120} />}
        </Field>
      </div>
      <div className="form-sheet__footer">
        <button type="submit" className="btn btn--primary" disabled={add.isPending || !values.body.trim()}>
          {add.isPending ? 'Adding…' : 'Drop it in the jar'}
        </button>
        <button type="button" className="btn btn--ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function OwnNote({ note }) {
  const remove = useRemoveNote();
  const [asking, setAsking] = useState(false);
  return (
    <li className="own-calls__item">
      <span className="own-calls__name jar-own__body">{note.body}</span>
      {asking ? (
        <span className="own-calls__confirm" role="group" aria-label="Take this note out of the jar">
          <button type="button" className="btn btn--danger btn--small" onClick={() => remove.mutate(note.id)} disabled={remove.isPending}>
            {remove.isPending ? 'Taking it out…' : 'Take it out'}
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

export function JarPage() {
  const { user, settings } = useOutletContext();
  const jar = useJar();
  const [stage, setStage] = useState('idle'); // idle | reaching | lifting | unfolding | reading
  const [note, setNote] = useState(null);
  const [error, setError] = useState(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState('');
  const cardRef = useRef(null);
  const pickButtonRef = useRef(null);
  const run = useRef(0);

  useEffect(() => () => {
    run.current += 1; // stop a pick in progress when leaving the page
  }, []);

  useEffect(() => {
    if (stage === 'reading') cardRef.current?.focus();
  }, [stage, note]);

  const pick = async () => {
    const id = ++run.current;
    const stillHere = () => run.current === id;
    setError(null);
    const fetching = pickNote(note?.id);
    try {
      if (prefersReducedMotion()) {
        const next = await fetching;
        if (!stillHere()) return;
        setNote(next);
        setStage('reading');
        return;
      }
      setNote(null);
      setStage('reaching');
      await wait(STEP_MS.reaching);
      if (!stillHere()) return;
      setStage('lifting');
      const [next] = await Promise.all([fetching, wait(STEP_MS.lifting)]);
      if (!stillHere()) return;
      setNote(next);
      setStage('unfolding');
      await wait(STEP_MS.unfolding);
      if (!stillHere()) return;
      setStage('reading');
    } catch (err) {
      if (!stillHere()) return;
      setError(err);
      setStage('idle');
    }
  };

  const putBack = () => {
    run.current += 1;
    setNote(null);
    setStage('idle');
    // Back to the button that starts it all again.
    requestAnimationFrame(() => pickButtonRef.current?.focus());
  };

  const busy = stage === 'reaching' || stage === 'lifting' || stage === 'unfolding';
  const skin = personaOf(user?.persona).skin[0];

  return (
    <section className="page page--jar">
      <RoomHeader place="jar" />
      <header className="page__header">
        <p className="page__eyebrow">The jar house</p>
        <h1 className="page__title">Notes you may pick</h1>
        <p className="page__intro">
          A jar full of little notes, some from kind strangers and some from you. Reach in and pick one whenever you
          like.
        </p>
      </header>

      <div className="calls-support">
        <p>Need a real person right now?</p>
        <button type="button" className="btn btn--secondary btn--small" onClick={() => setSupportOpen(true)}>
          Find support
        </button>
      </div>

      {jar.isPending ? (
        <SectionLoading label="Opening the jar" />
      ) : jar.isError ? (
        <SectionError error={jar.error} onRetry={jar.refetch} what="the jar" />
      ) : (
        <>
          <div className={`jar-stage jar-stage--${stage}`}>
            <div className="jar-stage__scene">
              <JarArt count={notesShown(jar.data.total)} />
              <div className="jar-stage__hand">
                <HandArt skin={skin} holding={stage === 'lifting'} />
              </div>
              {stage === 'unfolding' ? <span className="jar-stage__unfold" aria-hidden="true" /> : null}
            </div>

            <p className="visually-hidden" role="status">
              {busy ? 'Reaching into the jar…' : stage === 'reading' ? 'You picked a note.' : ''}
            </p>

            {stage === 'reading' && note ? (
              <NoteCard note={note} cardRef={cardRef} onAnother={pick} onPutBack={putBack} busy={busy} />
            ) : (
              <div className="jar-stage__actions">
                <button ref={pickButtonRef} type="button" className="btn btn--primary jar-pick" onClick={pick} disabled={busy}>
                  {busy ? 'Picking…' : 'Pick one'}
                </button>
                <p className="jar-stage__count">
                  {jar.data.total} {jar.data.total === 1 ? 'note' : 'notes'} in the jar
                </p>
              </div>
            )}
            {error ? <FormAlert>Couldn’t reach into the jar just now. {error.message}</FormAlert> : null}
          </div>

          <section className="own-calls" aria-labelledby="own-notes-title">
            <h2 id="own-notes-title" className="section-title">
              Your own notes
            </h2>
            <p className="own-calls__intro">Something you want to find again on a hard day. Only you will ever pick these.</p>
            <div className="jar-own__actions">
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  setAdded('');
                  setAdding(true);
                }}
                disabled={jar.data.mine.length >= jar.data.limit}
              >
                Add a note of your own
              </button>
              {jar.data.mine.length >= jar.data.limit ? (
                <p className="own-calls__full">
                  You’ve added {jar.data.limit} notes, the most there’s room for. Remove one to add another.
                </p>
              ) : null}
            </div>
            <p className="own-calls__added" role="status">
              {added}
            </p>
            {jar.data.mine.length ? (
              <ul className="own-calls__list" aria-label="Your notes">
                {jar.data.mine.map((n) => (
                  <OwnNote key={n.id} note={n} />
                ))}
              </ul>
            ) : null}
          </section>

          <FormSheet
            open={adding}
            onClose={() => setAdding(false)}
            eyebrow="The jar house"
            title="Add a note of your own"
            intro="Something you want to find again on a hard day. Only you will ever pick these."
          >
            <AddNoteForm
              onAdded={() => {
                setAdding(false);
                setAdded('Your note is in the jar.');
              }}
              onCancel={() => setAdding(false)}
            />
          </FormSheet>
        </>
      )}

      <SupportSheet open={supportOpen} onClose={() => setSupportOpen(false)} supportContact={settings?.supportContact} />
    </section>
  );
}
