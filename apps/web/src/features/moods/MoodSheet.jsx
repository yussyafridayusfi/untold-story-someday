import { useEffect, useId, useRef, useState } from 'react';
import { Field, FormAlert } from '../../components/Form.jsx';
import { MoodChip } from '../../components/MoodChip.jsx';
import { fieldErrors } from '../../lib/api.js';
import { EMOJI_CHOICES, NEW_MOOD, SWATCHES, validateMood } from './palette.js';
import { useCreateMood, useUpdateMood } from './useMoods.js';

/**
 * The side sheet for mixing a new mood or repainting one. `mood` is null for a new one.
 * A native <dialog>: Esc and the Cancel button close it, focus is trapped and returns to the opener.
 */
export function MoodSheet({ open, mood, onClose }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // React's autoFocus runs before the dialog is shown, so focus the name field once it is.
      dialog.querySelector('[data-autofocus]')?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={dialogRef} className="mood-sheet" onClose={onClose} aria-labelledby="mood-sheet-title">
      {/* Remount the form each time the sheet opens, so it starts from the mood being edited. */}
      {open ? <MoodForm key={mood?.id ?? 'new'} mood={mood} onDone={() => dialogRef.current?.close()} /> : null}
    </dialog>
  );
}

function MoodForm({ mood, onDone }) {
  const [form, setForm] = useState(() => (mood ? { emoji: mood.emoji, name: mood.name, color: mood.color } : NEW_MOOD));
  const [errors, setErrors] = useState({});
  const createMood = useCreateMood();
  const updateMood = useUpdateMood();
  const mutation = mood ? updateMood : createMood;
  const ids = useId();

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const color = form.color.toUpperCase();
  const isSwatch = SWATCHES.some((s) => s.hex === color);
  const isListedEmoji = EMOJI_CHOICES.includes(form.emoji);

  const submit = (event) => {
    event.preventDefault();
    const clientErrors = validateMood(form);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;
    const body = { emoji: form.emoji.trim(), name: form.name.trim(), color };
    mutation.mutate(mood ? { id: mood.id, ...body } : body, {
      onSuccess: onDone,
      onError: (error) => setErrors(fieldErrors(error)),
    });
  };

  const formError = mutation.error && !mutation.error.issues?.length ? mutation.error.message : null;
  const preview = { id: 'preview', emoji: form.emoji.trim() || '·', name: form.name.trim() || 'Your mood', color };

  return (
    <form className="mood-sheet__form" onSubmit={submit} noValidate>
      <header className="mood-sheet__header">
        <p className="page__eyebrow">The paint shed</p>
        <h2 id="mood-sheet-title" className="mood-sheet__title">
          {mood ? `Repaint ${mood.name}` : 'Mix a new mood'}
        </h2>
      </header>

      <div className="mood-sheet__body">
        <div className="mood-preview" style={{ '--mood': color }}>
          <span className="mood-preview__label">Preview</span>
          <span className="mood-preview__badge" aria-hidden="true">
            {preview.emoji}
          </span>
          <MoodChip mood={preview} />
        </div>

        <FormAlert>{formError}</FormAlert>

        <Field label="Name" errors={errors.name}>
          {(props) => (
            <input
              {...props}
              className="input"
              value={form.name}
              onChange={(event) => set('name', event.target.value)}
              maxLength={40}
              autoComplete="off"
              data-autofocus
              placeholder="Hopeful, Cozy, Restless…"
            />
          )}
        </Field>

        <fieldset className="mood-sheet__group" aria-describedby={errors.emoji ? `${ids}-emoji-error` : undefined}>
          <legend className="field__label">Emoji</legend>
          <div className="emoji-grid">
            {EMOJI_CHOICES.map((emoji) => (
              <label key={emoji} className="emoji-grid__option">
                <input
                  type="radio"
                  name={`${ids}-emoji`}
                  className="visually-hidden"
                  value={emoji}
                  checked={form.emoji === emoji}
                  onChange={() => set('emoji', emoji)}
                />
                <span className="emoji-grid__face">{emoji}</span>
              </label>
            ))}
          </div>
          <label className="mood-sheet__own" htmlFor={`${ids}-own-emoji`}>
            <span>Or type your own</span>
            <input
              id={`${ids}-own-emoji`}
              className="input mood-sheet__own-input"
              value={isListedEmoji ? '' : form.emoji}
              onChange={(event) => set('emoji', event.target.value)}
              autoComplete="off"
            />
          </label>
          {errors.emoji ? (
            <p id={`${ids}-emoji-error`} className="field__error">
              {errors.emoji[0]}
            </p>
          ) : null}
        </fieldset>

        <fieldset className="mood-sheet__group" aria-describedby={errors.color ? `${ids}-color-error` : undefined}>
          <legend className="field__label">Colour</legend>
          <div className="swatches">
            {SWATCHES.map((swatch) => (
              <label key={swatch.hex} className="swatches__option" style={{ '--swatch': swatch.hex }} title={swatch.name}>
                <input
                  type="radio"
                  name={`${ids}-color`}
                  className="visually-hidden"
                  value={swatch.hex}
                  checked={color === swatch.hex}
                  onChange={() => set('color', swatch.hex)}
                />
                <span className="swatches__dot" aria-hidden="true" />
                <span className="visually-hidden">{swatch.name}</span>
              </label>
            ))}
          </div>
          <label className={`custom-color${isSwatch ? '' : ' custom-color--active'}`}>
            <input
              type="color"
              className="custom-color__input"
              value={color.toLowerCase()}
              onChange={(event) => set('color', event.target.value)}
            />
            <span>Custom colour</span>
            <span className="custom-color__hex">{color}</span>
          </label>
          {errors.color ? (
            <p id={`${ids}-color-error`} className="field__error">
              {errors.color[0]}
            </p>
          ) : null}
        </fieldset>
      </div>

      <footer className="mood-sheet__footer">
        <button type="submit" className="btn btn--primary" disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving…' : mood ? 'Save changes' : 'Add to my moods'}
        </button>
        <button type="button" className="btn btn--ghost" onClick={onDone}>
          Cancel
        </button>
      </footer>
    </form>
  );
}
