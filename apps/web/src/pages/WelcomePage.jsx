import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router';
import { COMPANIONS } from '../features/companion/companions.js';
import { IslandCanvas } from '../features/island/IslandCanvas.jsx';
import { buildIsland } from '../features/island/islandMap.js';
import { spriteUrl } from '../features/island/sprites.js';
import { applyIslandTheme, islandThemeOf } from '../features/settings/islandTheme.js';
import { useUpdateSettings } from '../features/settings/useSettings.js';
import { fieldErrors } from '../lib/api.js';

const STORY = [
  'You step off a little boat onto a quiet island.',
  "There's a cottage, a garden waiting for seeds, and an old tower by the river.",
  'Someone has been keeping the lamps lit for you.',
];

/**
 * The first visit: a short story, then choosing and naming a companion. Shown once, while
 * settings.companionKind is empty. Skipping picks the cat, Mochi.
 */
export function WelcomePage() {
  const { user, settings } = useOutletContext();
  const navigate = useNavigate();
  const save = useUpdateSettings();
  const [step, setStep] = useState(0);
  const [kind, setKind] = useState('cat');
  const [name, setName] = useState(COMPANIONS.cat.defaultName);
  const [nameTouched, setNameTouched] = useState(false);
  const errors = fieldErrors(save.error);
  // This page sits outside AppLayout, so it shows the saved look itself.
  const theme = islandThemeOf(settings?.islandTheme);
  useEffect(() => {
    applyIslandTheme(theme);
  }, [theme]);
  const island = useMemo(() => buildIsland([], { theme }), [theme]);

  const choose = (k) => {
    setKind(k);
    if (!nameTouched) setName(COMPANIONS[k].defaultName);
  };

  const finish = (companionKind, companionName) =>
    save.mutate({ companionKind, companionName }, { onSuccess: () => navigate('/', { replace: true }) });

  return (
    <main className="welcome">
      <div className="welcome__scene" aria-hidden="true">
        <IslandCanvas island={island} />
      </div>
      <div className="welcome__card">
        <button type="button" className="welcome__skip btn btn--ghost btn--small" onClick={() => finish('cat', 'Mochi')}>
          Skip
        </button>

        {step < STORY.length ? (
          <>
            <p className="welcome__eyebrow">Welcome, {user.displayName}</p>
            <p className="welcome__story" aria-live="polite">
              {STORY[step]}
            </p>
            <button type="button" className="btn btn--primary" onClick={() => setStep((s) => s + 1)} autoFocus>
              {step === STORY.length - 1 ? 'Who is it?' : 'Continue'}
            </button>
          </>
        ) : (
          <form
            className="welcome__form"
            onSubmit={(e) => {
              e.preventDefault();
              finish(kind, name.trim() || COMPANIONS[kind].defaultName);
            }}
          >
            <h1 className="welcome__title">Choose your companion</h1>
            <p className="welcome__intro">They'll greet you each time you come home and ask how you're doing.</p>
            <fieldset className="companion-pick">
              <legend className="visually-hidden">Companion</legend>
              {Object.values(COMPANIONS).map((c) => (
                <label key={c.kind} className={kind === c.kind ? 'companion-card companion-card--on' : 'companion-card'}>
                  <input
                    type="radio"
                    name="companion"
                    value={c.kind}
                    checked={kind === c.kind}
                    onChange={() => choose(c.kind)}
                    className="visually-hidden"
                  />
                  <img src={spriteUrl(c.kind)} alt="" className="companion-card__sprite" draggable={false} />
                  <span className="companion-card__name">A {c.species}</span>
                  <span className="companion-card__blurb">{c.blurb}</span>
                </label>
              ))}
            </fieldset>
            <label className="field__label" htmlFor="companion-name">
              Their name
            </label>
            <input
              id="companion-name"
              className="input"
              value={name}
              maxLength={24}
              onChange={(e) => {
                setNameTouched(true);
                setName(e.target.value);
              }}
              aria-invalid={errors.companionName ? true : undefined}
            />
            {errors.companionName ? <p className="field__error">{errors.companionName[0]}</p> : null}
            {save.isError && !errors.companionName ? <p className="field__error">{save.error.message}</p> : null}
            <button type="submit" className="btn btn--primary btn--block" disabled={save.isPending}>
              {save.isPending ? 'Getting ready…' : `Go home with ${name.trim() || COMPANIONS[kind].defaultName}`}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
