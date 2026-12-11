import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router';
import { Field, FormAlert } from '../components/Form.jsx';
import { KeepsakeNote } from '../components/KeepsakeNote.jsx';
import { SectionError, SectionLoading } from '../components/QueryStatus.jsx';
import { RoomHeader } from '../components/RoomHeader.jsx';
import { companionOf } from '../features/companion/companions.js';
import { EnergyBattery } from '../features/entries/EnergyBattery.jsx';
import { PromptCard } from '../features/entries/PromptCard.jsx';
import { promptByKey } from '../features/entries/prompts.js';
import { entryKeys, useEntry, useRefreshAfterEntryChange, useTags } from '../features/entries/useEntries.js';
import { useMoods } from '../features/moods/useMoods.js';
import { useProgress } from '../features/progress/useHome.js';
import { api, fieldErrors } from '../lib/api.js';
import { formatEntryDate, formatTime, todayIn } from '../lib/dates.js';

const AUTOSAVE_MS = 5000;
const MAX_TAGS = 10;
const LEVELS = [1, 2, 3, 4, 5];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const normalizeTag = (raw) => raw.trim().replace(/^#+/, '').replace(/\s+/g, ' ').toLowerCase().slice(0, 30);

const isBlank = (form) => !form.title.trim() && !form.content.trim() && !form.moodId && form.tags.length === 0;

const toBody = (form) => ({
  entryDate: form.entryDate,
  title: form.title.trim() || null,
  content: form.content,
  moodId: form.moodId,
  moodIntensity: form.moodIntensity,
  energyLevel: form.energyLevel,
  tags: form.tags,
  promptKey: form.promptKey,
});

function validate(form) {
  const errors = {};
  if (!form.entryDate) errors.entryDate = ['Pick a date'];
  if (form.title.length > 200) errors.title = ['Title must be at most 200 characters'];
  return errors;
}

const formFromEntry = (entry) => ({
  entryDate: entry.entryDate,
  title: entry.title ?? '',
  content: entry.content ?? '',
  moodId: entry.moodId ?? null,
  moodIntensity: entry.moodIntensity ?? 3,
  energyLevel: entry.energyLevel ?? null,
  tags: entry.tags ?? [],
  promptKey: entry.promptKey ?? null,
});

// ---------- Save status ----------

function statusText(status, lastSavedAt, errorMessage, now) {
  switch (status) {
    case 'new':
      return 'Saves on its own as you write';
    case 'dirty':
      return 'Not saved yet';
    case 'saving':
      return 'Saving…';
    case 'saved':
      if (!lastSavedAt) return 'Saved';
      return now - lastSavedAt < 60_000 ? 'Saved just now' : `Saved at ${formatTime(lastSavedAt)}`;
    case 'invalid':
      return 'Not saved: check the highlighted field';
    case 'gone':
      return 'This entry no longer exists';
    case 'error':
      return `Couldn't save (${errorMessage}), will retry`;
    default:
      return '';
  }
}

// ---------- Small inputs ----------

function MoodPicker({ moods, value, onChange }) {
  const id = useId();
  return (
    <fieldset className="picker">
      <legend className="field__label">Mood</legend>
      <div className="mood-picker">
        <label className={`mood-option${value === null ? ' mood-option--selected' : ''}`}>
          <input type="radio" name={`${id}-mood`} checked={value === null} onChange={() => onChange(null)} />
          <span className="mood-option__name">No mood</span>
        </label>
        {moods.map((mood) => (
          <label
            key={mood.id}
            className={`mood-option${value === mood.id ? ' mood-option--selected' : ''}`}
            style={{ '--mood': mood.color }}
          >
            <input type="radio" name={`${id}-mood`} checked={value === mood.id} onChange={() => onChange(mood.id)} />
            <span className="mood-option__emoji" aria-hidden="true">
              {mood.emoji}
            </span>
            <span className="mood-option__name">
              {mood.name}
              {mood.isArchived ? <span className="visually-hidden"> (archived)</span> : null}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function LevelPicker({ label, hint, value, onChange, allowNone }) {
  const id = useId();
  return (
    <fieldset className="picker">
      <legend className="field__label">{label}</legend>
      <div className="level-picker">
        {allowNone ? (
          <label className={`level-option level-option--wide${value === null ? ' level-option--selected' : ''}`}>
            <input type="radio" name={id} checked={value === null} onChange={() => onChange(null)} />
            Not set
          </label>
        ) : null}
        {LEVELS.map((level) => (
          <label key={level} className={`level-option${value === level ? ' level-option--selected' : ''}`}>
            <input type="radio" name={id} checked={value === level} onChange={() => onChange(level)} />
            {level}
          </label>
        ))}
      </div>
      <p className="field__hint">{hint}</p>
    </fieldset>
  );
}

function TagInput({ tags, onChange, errors }) {
  const [draft, setDraft] = useState('');
  const suggestions = useTags();
  const listId = useId();

  /** Add each comma-separated name in `text` (typed, or pasted like "work, family"). */
  const addTags = (text) => {
    const next = [...tags];
    for (const name of text.split(',').map(normalizeTag)) {
      if (name && !next.includes(name) && next.length < MAX_TAGS) next.push(name);
    }
    if (next.length !== tags.length) onChange(next);
  };

  const commit = () => {
    addTags(draft);
    setDraft('');
  };

  // A comma finishes a tag; whatever follows the last comma stays in the box.
  const onDraftChange = (event) => {
    const value = event.target.value;
    if (!value.includes(',')) return setDraft(value);
    const parts = value.split(',');
    setDraft(parts.pop());
    addTags(parts.join(','));
  };

  const onKeyDown = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      commit();
    } else if (event.key === 'Backspace' && !draft && tags.length) {
      onChange(tags.slice(0, -1));
    }
  };

  const full = tags.length >= MAX_TAGS;

  return (
    <Field label="Tags" errors={errors} hint={full ? `That's the limit of ${MAX_TAGS} tags.` : 'Press Enter or comma to add.'}>
      {(props) => (
        <div className="tag-input">
          {tags.length ? (
            <ul className="tag-list" aria-label="Tags on this entry">
              {tags.map((tag) => (
                <li key={tag} className="tag tag--removable">
                  #{tag}
                  <button
                    type="button"
                    className="tag__remove"
                    aria-label={`Remove tag ${tag}`}
                    onClick={() => onChange(tags.filter((t) => t !== tag))}
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <input
            {...props}
            className="input"
            value={draft}
            onChange={onDraftChange}
            onKeyDown={onKeyDown}
            onBlur={commit}
            disabled={full}
            list={listId}
            placeholder={full ? '' : 'e.g. work, family'}
            autoComplete="off"
          />
          <datalist id={listId}>
            {suggestions.data
              ?.filter((t) => !tags.includes(t.name))
              .map((t) => <option key={t.name} value={t.name} />)}
          </datalist>
        </div>
      )}
    </Field>
  );
}

// ---------- The editor ----------

function EntryForm({ initialForm, initialEntry, editorKey, backTo, startDirty = false }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const refreshLists = useRefreshAfterEntryChange();
  const moods = useMoods();
  const progress = useProgress();
  const { settings } = useOutletContext();
  const companion = companionOf(settings);

  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  // Words brought over from the companion count as an edit, so they're saved without retyping.
  const [status, setStatus] = useState(initialEntry ? 'saved' : startDirty ? 'dirty' : 'new');
  const [errorMessage, setErrorMessage] = useState('');
  const [lastSavedAt, setLastSavedAt] = useState(initialEntry ? new Date(initialEntry.updatedAt) : null);
  const [currentMood, setCurrentMood] = useState(initialEntry?.mood ?? null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [keepsake, setKeepsake] = useState(false);
  const closeKeepsake = useCallback(() => setKeepsake(false), []);
  // Ticks so "Saved just now" turns into "Saved at 14:02" without another save.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(timer);
  }, []);

  // Refs so the autosave timer and exit handlers always see the latest values.
  const formRef = useRef(form);
  formRef.current = form;
  const entryIdRef = useRef(initialEntry?.id ?? null);
  const version = useRef(startDirty ? 1 : 0); // bumps on every edit
  const savedVersion = useRef(0); // the edit count the server has
  const rejectedVersion = useRef(-1); // a version the server refused (400); don't resend it unchanged
  const saving = useRef(false);

  // Mutations (not bare api calls) so a 401 here signs out the same way as everywhere else.
  const saveMutation = useMutation({
    mutationFn: ({ id, body }) =>
      id ? api(`/entries/${id}`, { method: 'PATCH', body }) : api('/entries', { method: 'POST', body }),
  });
  const deleteMutation = useMutation({
    mutationFn: (id) => api(`/entries/${id}`, { method: 'DELETE' }),
  });

  const update = (changes) => {
    setForm((prev) => ({ ...prev, ...changes }));
    version.current += 1;
    setStatus('dirty');
  };

  const save = useCallback(async () => {
    if (saving.current) return;
    const snapshotVersion = version.current;
    if (snapshotVersion === savedVersion.current || snapshotVersion === rejectedVersion.current) return;

    const snapshot = formRef.current;
    if (!entryIdRef.current && isBlank(snapshot)) {
      // Nothing worth creating yet (e.g. only the date was changed).
      savedVersion.current = snapshotVersion;
      setStatus('new');
      return;
    }
    const clientErrors = validate(snapshot);
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors);
      rejectedVersion.current = snapshotVersion;
      setStatus('invalid');
      return;
    }

    saving.current = true;
    setStatus('saving');
    try {
      const wasNew = !entryIdRef.current;
      const entry = await saveMutation.mutateAsync({ id: entryIdRef.current, body: toBody(snapshot) });
      entryIdRef.current = entry.id;
      queryClient.setQueryData(entryKeys.detail(entry.id), entry);
      if (wasNew) {
        if (settings.celebrationsEnabled) setKeepsake(true);
        // Same editor instance (editorKey is carried along), so the text box keeps focus and caret.
        navigate(`/journal/${entry.id}`, { replace: true, state: { editorKey, from: backTo.path } });
      }
      savedVersion.current = snapshotVersion;
      setErrors({});
      setLastSavedAt(new Date(entry.updatedAt));
      setCurrentMood(entry.mood);
      setStatus(version.current === snapshotVersion ? 'saved' : 'dirty');
      refreshLists();
    } catch (error) {
      if (error.status === 400) {
        setErrors(fieldErrors(error));
        rejectedVersion.current = snapshotVersion;
        setStatus('invalid');
      } else if (error.status === 404) {
        setStatus('gone');
        savedVersion.current = Infinity; // stop retrying
      } else if (error.status !== 401) {
        setErrorMessage(error.status === 0 ? "can't reach the server" : error.message.replace(/\.$/, ''));
        setStatus('error'); // the next tick retries
      }
    } finally {
      saving.current = false;
    }
  }, [backTo.path, editorKey, navigate, queryClient, refreshLists, saveMutation, settings.celebrationsEnabled]);

  const saveRef = useRef(save);
  saveRef.current = save;

  // Autosave every 5 seconds while there are unsaved changes.
  useEffect(() => {
    const timer = setInterval(() => saveRef.current(), AUTOSAVE_MS);
    return () => clearInterval(timer);
  }, []);

  // Leaving: flush unsaved changes. keepalive lets the request finish even if the tab is closing.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    const flush = ({ leaving = false } = {}) => {
      const pending = version.current !== savedVersion.current && version.current !== rejectedVersion.current;
      const snapshot = formRef.current;
      if (!pending) return;
      // Mid-save: wait for it, unless the editor is closing on an existing entry, where the newest
      // text must go now. (A new entry mid-create is skipped so leaving can't create a duplicate.)
      if (saving.current && !(leaving && entryIdRef.current)) return;
      if (!entryIdRef.current && isBlank(snapshot)) return;
      if (Object.keys(validate(snapshot)).length) return;
      // Only count it as saved once the server says so: pagehide also fires when a phone switches
      // apps and the page is later restored, and a failed flush must leave autosave something to retry.
      const flushVersion = version.current;
      const id = entryIdRef.current;
      saving.current = true;
      api(id ? `/entries/${id}` : '/entries', { method: id ? 'PATCH' : 'POST', body: toBody(snapshot), keepalive: true })
        .then((entry) => {
          entryIdRef.current = entry.id; // a restored page must PATCH next time, not create a duplicate
          savedVersion.current = Math.max(savedVersion.current, flushVersion);
          queryClient.setQueryData(entryKeys.detail(entry.id), entry);
          refreshLists();
          setLastSavedAt(new Date(entry.updatedAt));
          setStatus(version.current === flushVersion ? 'saved' : 'dirty');
        })
        .catch(() => {})
        .finally(() => {
          saving.current = false;
        });
    };
    const warnIfUnsaved = (event) => {
      if (version.current !== savedVersion.current || saving.current) event.preventDefault();
    };
    const onPageHide = () => flush();
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', warnIfUnsaved);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', warnIfUnsaved);
      mounted.current = false;
      // Navigating elsewhere in the app. Wait a tick: React's dev-mode double mount also runs this
      // cleanup, and flushing then would save outside the normal path (no redirect to the new id).
      setTimeout(() => {
        if (!mounted.current) flush({ leaving: true });
      }, 0);
    };
  }, [queryClient, refreshLists]);

  // Ctrl/Cmd+S saves now instead of opening the browser's save dialog.
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const deleteEntry = () => {
    const id = entryIdRef.current;
    deleteMutation.mutate(id, {
      onSuccess: () => {
        savedVersion.current = version.current; // nothing left to flush
        queryClient.removeQueries({ queryKey: entryKeys.detail(id) });
        refreshLists();
        navigate(backTo.path, { replace: true });
      },
    });
  };

  // Active moods, plus this entry's mood if it has since been archived (so it still shows as chosen).
  const pickable = (moods.data ?? []).filter((m) => !m.isArchived || m.id === form.moodId);
  if (currentMood && form.moodId === currentMood.id && !pickable.some((m) => m.id === currentMood.id)) {
    pickable.push(currentMood);
  }

  const words = form.content.trim() ? form.content.trim().split(/\s+/).length : 0;
  const canSaveNow = status === 'dirty' || status === 'error';

  return (
    <section className="page page--editor">
      <div className="editor-bar">
        <RoomHeader place={backTo.place} placeTo={backTo.path} here={entryIdRef.current ? 'A memory' : 'A new memory'}>
          <p className={`save-status save-status--${status}`} role="status" aria-live="polite">
            <span className="save-status__dot" aria-hidden="true" />
            {statusText(status, lastSavedAt, errorMessage, now)}
          </p>
          {canSaveNow ? (
            <button type="button" className="btn btn--secondary btn--small" onClick={() => saveRef.current()}>
              Save now
            </button>
          ) : null}
        </RoomHeader>
      </div>

      <header className="page__header">
        <p className="page__eyebrow">{entryIdRef.current ? 'A memory' : 'A new memory'}</p>
        <h1 className="page__title">{form.entryDate ? formatEntryDate(form.entryDate, { long: true }) : 'Pick a date'}</h1>
      </header>

      {status === 'gone' ? (
        <FormAlert>This entry was deleted, so changes here can't be saved.</FormAlert>
      ) : null}

      <div className="editor">
        <div className="editor__writing">
          <PromptCard promptKey={form.promptKey} onChange={(promptKey) => update({ promptKey })} />
          <Field label="Title (optional)" errors={errors.title}>
            {(props) => (
              <input
                {...props}
                className="input input--title"
                value={form.title}
                onChange={(event) => update({ title: event.target.value })}
                maxLength={200}
                placeholder="Name this memory"
              />
            )}
          </Field>
          <Field label="What's on your mind today?" errors={errors.content} hint={`${words} ${words === 1 ? 'word' : 'words'}`}>
            {(props) => (
              <textarea
                {...props}
                className="input editor__text"
                value={form.content}
                onChange={(event) => update({ content: event.target.value })}
                placeholder={promptByKey(form.promptKey) ? 'Start anywhere. A line is enough.' : 'Anything at all. A line is enough.'}
                rows={14}
                // Opening "Write today's entry" should mean you can type straight away.
                // eslint-disable-next-line jsx-a11y/no-autofocus
                autoFocus={!initialEntry}
              />
            )}
          </Field>
        </div>

        <aside className="editor__details" aria-label="Entry details">
          <Field label="Date" errors={errors.entryDate}>
            {(props) => (
              <input
                {...props}
                type="date"
                className="input"
                value={form.entryDate}
                onChange={(event) => update({ entryDate: event.target.value })}
                required
              />
            )}
          </Field>

          {moods.isPending ? (
            <SectionLoading label="Loading moods" />
          ) : moods.isError ? (
            <SectionError error={moods.error} onRetry={moods.refetch} what="your moods" />
          ) : (
            <MoodPicker moods={pickable} value={form.moodId} onChange={(moodId) => update({ moodId })} />
          )}
          {errors.moodId ? <p className="field__error">{errors.moodId[0]}</p> : null}

          {form.moodId ? (
            <LevelPicker
              label="How strong"
              hint="1 is barely there, 5 is all of you."
              value={form.moodIntensity}
              onChange={(moodIntensity) => update({ moodIntensity })}
            />
          ) : null}

          <EnergyBattery value={form.energyLevel} onChange={(energyLevel) => update({ energyLevel })} />

          <TagInput tags={form.tags} onChange={(tags) => update({ tags })} errors={errors.tags ?? errors['tags.0']} />

          {entryIdRef.current ? (
            <div className="danger-zone">
              {deleteMutation.isError ? <FormAlert>Couldn't delete: {deleteMutation.error.message}</FormAlert> : null}
              {confirmingDelete ? (
                <div className="danger-zone__confirm" role="group" aria-label="Confirm delete">
                  <p>Delete this entry for good? This can't be undone.</p>
                  <div className="panel__actions">
                    <button
                      type="button"
                      className="btn btn--danger btn--small"
                      onClick={deleteEntry}
                      disabled={deleteMutation.isPending}
                    >
                      {deleteMutation.isPending ? 'Deleting…' : 'Delete entry'}
                    </button>
                    {/* The confirm replaces the button that had focus; land on the safe choice. */}
                    {/* eslint-disable-next-line jsx-a11y/no-autofocus */}
                    <button type="button" className="btn btn--ghost btn--small" onClick={() => setConfirmingDelete(false)} autoFocus>
                      Keep it
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" className="btn btn--ghost btn--small" onClick={() => setConfirmingDelete(true)}>
                  Delete entry
                </button>
              )}
            </div>
          ) : null}
        </aside>
      </div>

      {keepsake ? (
        <KeepsakeNote
          companion={companion}
          chatter={settings.companionChatter}
          count={progress.data?.totals.memories}
          onClose={closeKeepsake}
        />
      ) : null}
    </section>
  );
}

/** Where "Back" goes: the calendar when the entry was opened from it, otherwise the journal list. */
function backLink(from) {
  // Only in-app paths (state is set by our own links, but never trust it as a URL).
  if (typeof from === 'string' && from.startsWith('/calendar')) return { path: from, place: 'garden' };
  return { path: '/journal', place: 'study' };
}

/** Loads the entry (or prepares a blank one), then hands it to the form. */
export function EntryEditorPage() {
  const { entryId } = useParams();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { settings } = useOutletContext();
  const isNew = entryId === 'new';

  // After the first save, /journal/new is replaced by /journal/:id with the same key in history state,
  // so the form stays mounted (no flicker, caret stays put). The save seeds the query cache, so the
  // entry is already "loaded" here. Opening "new" again gets a fresh key.
  const editorKey = location.state?.editorKey ?? (isNew ? `new-${location.key}` : entryId);

  const entry = useEntry(entryId, { enabled: !isNew });
  const backTo = backLink(location.state?.from);

  if (isNew) {
    const requested = searchParams.get('date');
    const entryDate = /^\d{4}-\d{2}-\d{2}$/.test(requested ?? '') ? requested : todayIn(settings?.timezone);
    // From the companion: ?prompt=<key>&mood=<id>, and their own words in router state (never the URL).
    const promptKey = promptByKey(searchParams.get('prompt'))?.key ?? null;
    const moodParam = searchParams.get('mood');
    const moodId = UUID.test(moodParam ?? '') ? moodParam : null;
    const draft = typeof location.state?.draft === 'string' ? location.state.draft.slice(0, 5000) : '';
    const blank = { entryDate, title: '', content: draft, moodId, moodIntensity: 3, energyLevel: null, tags: [], promptKey };
    return (
      <EntryForm
        key={editorKey}
        editorKey={editorKey}
        backTo={backTo}
        initialForm={blank}
        initialEntry={null}
        startDirty={Boolean(draft.trim())}
      />
    );
  }

  if (entry.isPending) {
    return (
      <section className="page">
        <RoomHeader place="study" here="A memory" />
        <SectionLoading label="Opening entry" />
      </section>
    );
  }
  if (entry.isError) {
    return (
      <section className="page">
        <RoomHeader place="study" here="A memory" />
        {entry.error.status === 404 ? (
          <div className="empty">
            <p className="empty__label">Entry not found</p>
            <p className="empty__text">It may have been deleted.</p>
            <Link to="/journal" className="btn btn--secondary btn--small empty__action">
              Back to journal
            </Link>
          </div>
        ) : (
          <SectionError error={entry.error} onRetry={entry.refetch} what="this entry" />
        )}
      </section>
    );
  }

  return (
    <EntryForm
      key={editorKey}
      editorKey={editorKey}
      backTo={backTo}
      initialForm={formFromEntry(entry.data)}
      initialEntry={entry.data}
    />
  );
}
