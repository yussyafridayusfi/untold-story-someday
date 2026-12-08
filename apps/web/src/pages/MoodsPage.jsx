import { useState } from 'react';
import { Field, FormAlert } from '../components/Form.jsx';
import { SectionError, SectionLoading } from '../components/QueryStatus.jsx';
import { useCreateMood, useMoods, useReorderMoods, useUpdateMood } from '../features/moods/useMoods.js';
import { fieldErrors } from '../lib/api.js';

const EMPTY_FORM = { emoji: '', name: '', color: '#6B8F71' };

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** Client-side mirror of the API rules, so most mistakes show before a round trip. */
function validateMood({ emoji, name, color }) {
  const errors = {};
  if (!name.trim()) errors.name = ['Name is required'];
  else if (name.trim().length > 40) errors.name = ['Name must be at most 40 characters'];
  if (!emoji.trim()) errors.emoji = ['Emoji is required'];
  else if ([...graphemes.segment(emoji.trim())].length !== 1) errors.emoji = ['Use a single emoji'];
  if (!/^#[0-9A-Fa-f]{6}$/.test(color)) errors.color = ['Use a color like #3E6B5C'];
  return errors;
}

function MoodFields({ value, onChange, errors, idPrefix }) {
  const set = (key) => (event) => onChange({ ...value, [key]: event.target.value });
  return (
    <div className="mood-fields">
      <Field label="Emoji" errors={errors.emoji}>
        {(props) => (
          <input
            {...props}
            className="input mood-fields__emoji"
            value={value.emoji}
            onChange={set('emoji')}
            autoComplete="off"
          />
        )}
      </Field>
      <Field label="Name" errors={errors.name}>
        {(props) => (
          <input
            {...props}
            className="input"
            value={value.name}
            onChange={set('name')}
            maxLength={40}
            autoComplete="off"
            name={`${idPrefix}-name`}
          />
        )}
      </Field>
      <Field label="Color" errors={errors.color}>
        {(props) => (
          <div className="color-input">
            <input {...props} type="color" className="color-input__swatch" value={value.color} onChange={set('color')} />
            <span className="color-input__hex">{value.color.toUpperCase()}</span>
          </div>
        )}
      </Field>
    </div>
  );
}

function AddMoodForm() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const createMood = useCreateMood();

  const submit = (event) => {
    event.preventDefault();
    const clientErrors = validateMood(form);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;
    createMood.mutate(
      { emoji: form.emoji.trim(), name: form.name.trim(), color: form.color },
      {
        onSuccess: () => {
          setForm(EMPTY_FORM);
          setErrors({});
        },
        onError: (error) => setErrors(fieldErrors(error)),
      },
    );
  };

  const formError = createMood.error && !createMood.error.issues.length ? createMood.error.message : null;

  return (
    <form className="panel" onSubmit={submit} noValidate>
      <h2 className="panel__title">Add a mood</h2>
      <FormAlert>{formError}</FormAlert>
      <MoodFields value={form} onChange={setForm} errors={errors} idPrefix="new" />
      <div className="panel__actions">
        <button type="submit" className="btn btn--primary" disabled={createMood.isPending}>
          {createMood.isPending ? 'Adding…' : 'Add mood'}
        </button>
      </div>
    </form>
  );
}

function MoodRow({ mood, index, count, onMove }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const updateMood = useUpdateMood();

  const startEdit = () => {
    setForm({ emoji: mood.emoji, name: mood.name, color: mood.color });
    setErrors({});
    updateMood.reset();
    setEditing(true);
  };

  const save = (event) => {
    event.preventDefault();
    const clientErrors = validateMood(form);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;
    updateMood.mutate(
      { id: mood.id, emoji: form.emoji.trim(), name: form.name.trim(), color: form.color },
      { onSuccess: () => setEditing(false), onError: (error) => setErrors(fieldErrors(error)) },
    );
  };

  const toggleArchived = () => updateMood.mutate({ id: mood.id, isArchived: !mood.isArchived });

  const formError = updateMood.error && !updateMood.error.issues.length ? updateMood.error.message : null;
  const uses = mood.entryCount === 1 ? '1 entry' : `${mood.entryCount} entries`;

  if (editing) {
    return (
      <li className="mood-row mood-row--editing">
        <form onSubmit={save} noValidate className="mood-row__form">
          <FormAlert>{formError}</FormAlert>
          <MoodFields value={form} onChange={setForm} errors={errors} idPrefix={mood.id} />
          <div className="panel__actions">
            <button type="submit" className="btn btn--primary btn--small" disabled={updateMood.isPending}>
              {updateMood.isPending ? 'Saving…' : 'Save'}
            </button>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="mood-row" style={{ '--mood': mood.color }}>
      <span className="mood-row__badge" aria-hidden="true">
        {mood.emoji}
      </span>
      <div className="mood-row__text">
        <span className="mood-row__name">{mood.name}</span>
        <span className="mood-row__meta">
          {uses}
          {mood.isDefault ? ' · starter mood' : ''}
        </span>
      </div>
      {formError ? (
        <p className="field__error mood-row__error" role="alert">
          {formError}
        </p>
      ) : null}
      <div className="mood-row__actions">
        {!mood.isArchived ? (
          <>
            <button
              type="button"
              className="icon-btn icon-btn--small"
              onClick={() => onMove(index, -1)}
              disabled={index === 0}
              aria-label={`Move ${mood.name} up`}
              title="Move up"
            >
              <span aria-hidden="true">↑</span>
            </button>
            <button
              type="button"
              className="icon-btn icon-btn--small"
              onClick={() => onMove(index, 1)}
              disabled={index === count - 1}
              aria-label={`Move ${mood.name} down`}
              title="Move down"
            >
              <span aria-hidden="true">↓</span>
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--small"
              onClick={startEdit}
              aria-label={`Edit ${mood.name}`}
            >
              Edit
            </button>
          </>
        ) : null}
        <button
          type="button"
          className="btn btn--ghost btn--small"
          onClick={toggleArchived}
          disabled={updateMood.isPending}
          aria-label={`${mood.isArchived ? 'Restore' : 'Archive'} ${mood.name}`}
        >
          {mood.isArchived ? 'Restore' : 'Archive'}
        </button>
      </div>
    </li>
  );
}

export function MoodsPage() {
  const moods = useMoods();
  const reorder = useReorderMoods();

  const active = moods.data?.filter((m) => !m.isArchived) ?? [];
  const archived = moods.data?.filter((m) => m.isArchived) ?? [];

  // Archived moods keep their place at the end; only active ones are reordered.
  const move = (index, delta) => {
    const ids = active.map((m) => m.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    reorder.mutate([...ids, ...archived.map((m) => m.id)]);
  };

  return (
    <section className="page">
      <header className="page__header">
        <h1 className="page__title">Master Mood Category</h1>
        <p className="page__intro">
          The moods you pick from when you write. Archiving a mood hides it from the picker but keeps it on past
          entries.
        </p>
      </header>

      <div className="moods-layout">
        <div className="moods-layout__list">
          <h2 className="section-title">Your moods</h2>
          {reorder.isError ? <FormAlert>Couldn't save the new order. {reorder.error.message}</FormAlert> : null}
          {moods.isPending ? (
            <SectionLoading label="Loading moods" />
          ) : moods.isError ? (
            <SectionError error={moods.error} onRetry={moods.refetch} what="your moods" />
          ) : active.length === 0 ? (
            <div className="empty">
              <p className="empty__label">No active moods</p>
              <p className="empty__text">Restore an archived mood below, or add a new one.</p>
            </div>
          ) : (
            <ol className="mood-list">
              {active.map((mood, index) => (
                <MoodRow key={mood.id} mood={mood} index={index} count={active.length} onMove={move} />
              ))}
            </ol>
          )}

          {archived.length > 0 ? (
            <details className="archived">
              <summary className="archived__summary">Archived ({archived.length})</summary>
              <ul className="mood-list">
                {archived.map((mood, index) => (
                  <MoodRow key={mood.id} mood={mood} index={index} count={archived.length} onMove={() => {}} />
                ))}
              </ul>
            </details>
          ) : null}
        </div>

        <AddMoodForm />
      </div>
    </section>
  );
}
