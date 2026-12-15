import { useEffect, useId, useMemo, useState } from 'react';
import { useLocation, useOutletContext } from 'react-router';
import { Field, FormAlert, PasswordInput } from '../components/Form.jsx';
import { PasswordChecklist } from '../components/PasswordChecklist.jsx';
import { passwordProblems } from '../features/auth/passwordRules.js';
import { USERNAME_HINT, usernameProblem } from '../features/auth/usernameRules.js';
import { COMPANIONS, companionOf } from '../features/companion/companions.js';
import { useLogout, useResendVerification } from '../features/auth/useAuth.js';
import { spriteUrl } from '../features/island/sprites.js';
import { THEMES, islandThemeOf } from '../features/settings/islandTheme.js';
import { PERSONAS, personaOf } from '../features/profile/personas.js';
import { collectionBadges } from '../features/progress/achievements.js';
import { useProgress } from '../features/progress/useHome.js';
import {
  useChangeEmail,
  useChangePassword,
  useExportData,
  useSetSetting,
  useUpdateSettings,
} from '../features/settings/useSettings.js';
import { fieldErrors } from '../lib/api.js';
import { formatEntryDate, todayIn } from '../lib/dates.js';
import { RoomHeader } from '../components/RoomHeader.jsx';

function deviceTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

/** Every zone the browser knows, plus the saved one in case this browser's list lacks it (e.g. "UTC"). */
function useTimeZones(current) {
  return useMemo(() => {
    let zones = [];
    try {
      zones = Intl.supportedValuesOf('timeZone');
    } catch {
      zones = [];
    }
    const all = new Set([...zones, 'UTC', current].filter(Boolean));
    return [...all].sort((a, b) => a.localeCompare(b));
  }, [current]);
}

/** "Asia/Jakarta, 4:12 PM now": the clock makes it easy to confirm the right zone was picked. */
function zoneClock(timeZone) {
  try {
    return new Intl.DateTimeFormat(undefined, { timeZone, hour: 'numeric', minute: '2-digit' }).format(new Date());
  } catch {
    return null;
  }
}

function SettingsSection({ id: anchor, title, intro, children }) {
  const id = useId();
  return (
    <section id={anchor} className="settings-section" aria-labelledby={id}>
      <h2 id={id} className="section-title">
        {title}
      </h2>
      {intro ? <p className="settings-section__intro">{intro}</p> : null}
      {children}
    </section>
  );
}

const BIO_MAX = 280;

/** The character you walk the island as. Saved the moment it's picked, like the HUD shows it. */
function PersonaPicker({ persona }) {
  const save = useSetSetting();
  const name = useId();
  const current = personaOf(persona).key;
  return (
    <fieldset className="picker">
      <legend className="field__label">Your picture</legend>
      <div className="persona-picker">
        {PERSONAS.map((option) => (
          <label key={option.key} className={`persona-option${current === option.key ? ' persona-option--selected' : ''}`}>
            <input
              type="radio"
              name={name}
              value={option.key}
              checked={current === option.key}
              onChange={() => save.mutate({ persona: option.key })}
            />
            <span className="persona-option__frame" aria-hidden="true">
              <img src={spriteUrl('personDown', 0, { persona: option.key })} alt="" draggable={false} />
            </span>
            <span className="persona-option__name">{option.label}</span>
          </label>
        ))}
      </div>
      <p className="field__hint">This is you on the island, and on your card in the corner.</p>
      {save.isError ? <FormAlert>Couldn't save that. {save.error.message}</FormAlert> : null}
    </fieldset>
  );
}

/** A small form over a few account fields: tracks what changed and sends only that. */
function useAccountForm(saved) {
  const [form, setForm] = useState(saved);
  const [localErrors, setLocalErrors] = useState({});
  const update = useUpdateSettings();
  const changes = Object.fromEntries(Object.entries(form).filter(([key, value]) => value !== saved[key]));
  const dirty = Object.keys(changes).length > 0;
  const set = (key) => (event) => {
    update.reset();
    setForm((f) => ({ ...f, [key]: event.target.value }));
  };
  return { form, setForm, set, changes, dirty, update, errors: { ...fieldErrors(update.error), ...localErrors }, setLocalErrors };
}

function SaveRow({ update, dirty, label, done = 'Saved.' }) {
  return (
    <div className="settings-actions">
      <button type="submit" className="btn btn--primary" disabled={update.isPending || !dirty}>
        {update.isPending ? 'Saving…' : label}
      </button>
      <p className="settings-status" role="status">
        {update.isSuccess && !dirty ? done : ''}
      </p>
    </div>
  );
}

function ProfileForm({ user }) {
  const savedOf = (u) => ({ displayName: u.displayName, username: u.username, bio: u.bio ?? '' });
  const { form, setForm, set, changes, dirty, update, errors, setLocalErrors } = useAccountForm(savedOf(user));

  const submit = (event) => {
    event.preventDefault();
    const next = {};
    if (!form.displayName.trim()) next.displayName = ['Tell us what to call you'];
    const nameProblem = usernameProblem(form.username);
    if (nameProblem) next.username = [nameProblem];
    if (form.bio.trim().length > BIO_MAX) next.bio = [`Keep it to ${BIO_MAX} characters`];
    setLocalErrors(next);
    if (Object.keys(next).length || !dirty) return;
    update.mutate(changes, { onSuccess: ({ user: savedUser }) => setForm(savedOf(savedUser)) });
  };

  const bioLeft = BIO_MAX - form.bio.length;

  return (
    <form className="form settings-form" onSubmit={submit} noValidate>
      <FormAlert>{update.isError && !update.error.issues.length ? update.error.message : null}</FormAlert>

      <Field label="What should we call you?" errors={errors.displayName}>
        {(a11y) => (
          <input
            {...a11y}
            className="input"
            autoComplete="nickname"
            maxLength={60}
            value={form.displayName}
            onChange={set('displayName')}
          />
        )}
      </Field>

      <Field label="Username" errors={errors.username} hint={USERNAME_HINT}>
        {(a11y) => (
          <input
            {...a11y}
            className="input"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={20}
            value={form.username}
            onChange={set('username')}
          />
        )}
      </Field>

      <Field
        label="A little about you (optional)"
        errors={errors.bio}
        hint={
          <span aria-live="polite">
            Shown on your card on the island. {bioLeft >= 0 ? `${bioLeft} characters left.` : `${-bioLeft} too many.`}
          </span>
        }
      >
        {(a11y) => (
          <textarea
            {...a11y}
            className="input settings-bio"
            rows={3}
            value={form.bio}
            onChange={set('bio')}
            placeholder="Collecting small good things."
          />
        )}
      </Field>

      <SaveRow update={update} dirty={dirty} label="Save profile" />
    </form>
  );
}

function TimeForm({ settings }) {
  const savedOf = (s) => ({ timezone: s.timezone, defaultLetterEmail: s.defaultLetterEmail ?? '' });
  const { form, setForm, set, changes, dirty, update, errors } = useAccountForm(savedOf(settings));
  const zones = useTimeZones(form.timezone);
  const device = deviceTimeZone();
  const clock = zoneClock(form.timezone);

  const submit = (event) => {
    event.preventDefault();
    if (!dirty) return;
    update.mutate(changes, { onSuccess: ({ settings: savedSettings }) => setForm(savedOf(savedSettings)) });
  };

  return (
    <form className="form settings-form" onSubmit={submit} noValidate>
      <FormAlert>{update.isError && !update.error.issues.length ? update.error.message : null}</FormAlert>

      <Field
        label="Time zone"
        errors={errors.timezone}
        hint={
          <>
            Used for "today" in your journal, the calendar, and when letters open.
            {clock ? ` It's ${clock} there now.` : null}
          </>
        }
      >
        {(a11y) => (
          <div className="settings-zone">
            <select {...a11y} className="input" value={form.timezone} onChange={set('timezone')}>
              {zones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
            {device && device !== form.timezone ? (
              <button
                type="button"
                className="btn btn--secondary btn--small"
                onClick={() => set('timezone')({ target: { value: device } })}
              >
                Use this device's zone ({device.replaceAll('_', ' ')})
              </button>
            ) : null}
          </div>
        )}
      </Field>

      <Field
        label="Send letters to"
        errors={errors.defaultLetterEmail}
        hint="Optional. Filled in on new letters; they always open here in the tower too."
      >
        {(a11y) => (
          <input
            {...a11y}
            className="input"
            type="email"
            autoComplete="email"
            value={form.defaultLetterEmail}
            onChange={set('defaultLetterEmail')}
          />
        )}
      </Field>

      <SaveRow update={update} dirty={dirty} label="Save changes" />
    </form>
  );
}

const EMPTY_EMAIL = { email: '', currentPassword: '' };

function EmailForm({ user }) {
  const [form, setForm] = useState(EMPTY_EMAIL);
  const [localErrors, setLocalErrors] = useState({});
  const change = useChangeEmail();
  const confirm = useResendVerification();
  const errors = { ...fieldErrors(change.error), ...localErrors };

  const set = (key) => (event) => {
    if (change.isSuccess || change.isError) change.reset();
    setForm((f) => ({ ...f, [key]: event.target.value }));
  };

  const submit = (event) => {
    event.preventDefault();
    const next = {};
    if (!form.email.trim()) next.email = ['Enter the new email'];
    if (!form.currentPassword) next.currentPassword = ['Enter your current password'];
    setLocalErrors(next);
    if (Object.keys(next).length) return;
    change.mutate({ email: form.email.trim(), currentPassword: form.currentPassword }, { onSuccess: () => setForm(EMPTY_EMAIL) });
  };

  return (
    <form className="form settings-form" onSubmit={submit} noValidate>
      <div className="field">
        <span className="field__label">Your email now</span>
        <p className="settings-readonly">
          {user.email}{' '}
          <span className={`settings-tag${user.emailVerifiedAt ? ' settings-tag--ok' : ''}`}>
            {user.emailVerifiedAt ? 'Confirmed' : 'Not confirmed yet'}
          </span>
        </p>
        <p className="field__hint">
          You can sign in with it or with your username. It doesn't have to be a real address; confirming it only
          matters if you want letters from the tower in your inbox.
        </p>
        {!user.emailVerifiedAt ? (
          confirm.isSuccess ? (
            <FormAlert tone="info">A link is on its way to {user.email}. Open it to confirm.</FormAlert>
          ) : (
            <div>
              <button
                type="button"
                className="btn btn--secondary btn--small"
                onClick={() => confirm.mutate()}
                disabled={confirm.isPending}
              >
                {confirm.isPending ? 'Sending…' : 'Send me a link to confirm it'}
              </button>
            </div>
          )
        ) : null}
        <FormAlert>{confirm.isError ? confirm.error.message : null}</FormAlert>
      </div>

      {change.isSuccess ? <FormAlert tone="info">Changed. You can sign in with {change.data.user.email} now.</FormAlert> : null}
      <FormAlert>{change.isError && !change.error.issues?.length ? change.error.message : null}</FormAlert>

      <Field label="New email" errors={errors.email}>
        {(a11y) => (
          <input {...a11y} className="input" type="email" autoComplete="email" value={form.email} onChange={set('email')} />
        )}
      </Field>
      <Field label="Current password" errors={errors.currentPassword} hint="So nobody else can move your account.">
        {(a11y) => (
          <PasswordInput
            {...a11y}
            autoComplete="current-password"
            value={form.currentPassword}
            onChange={set('currentPassword')}
          />
        )}
      </Field>
      <div className="settings-actions">
        <button type="submit" className="btn btn--primary" disabled={change.isPending}>
          {change.isPending ? 'Changing email…' : 'Change email'}
        </button>
      </div>
    </form>
  );
}

function LeaveIsland() {
  const logout = useLogout();
  return (
    <div className="settings-actions">
      <button type="button" className="btn btn--secondary" onClick={() => logout.mutate()} disabled={logout.isPending}>
        <span aria-hidden="true">🚪</span> {logout.isPending ? 'Signing out…' : 'Sign out'}
      </button>
    </div>
  );
}

// ---------- Companion ----------

const SWITCHES = [
  { key: 'companionChatter', label: 'Greet me when I arrive', hint: 'Your companion says hello and asks how you are.' },
  { key: 'questsEnabled', label: "Show today's little quests", hint: 'Three gentle ideas for the day. They reset each morning.' },
  { key: 'celebrationsEnabled', label: 'Celebrate with me', hint: 'A small moment on the island when something new appears.' },
];

function CompanionSettings({ settings }) {
  const companion = companionOf(settings);
  const [kind, setKind] = useState(companion.kind);
  const [name, setName] = useState(companion.name);
  const [error, setError] = useState(null);
  const update = useUpdateSettings();
  const toggle = useSetSetting();
  const groupName = useId();

  const dirty = kind !== companion.kind || name.trim() !== companion.name;
  const submit = (event) => {
    event.preventDefault();
    if (!name.trim()) {
      setError(['Give your companion a name']);
      return;
    }
    setError(null);
    update.mutate({ companionKind: kind, companionName: name.trim() });
  };

  return (
    <div className="companion-settings">
      <form className="form settings-form" onSubmit={submit} noValidate>
        <fieldset className="picker">
          <legend className="field__label">Who keeps you company</legend>
          <div className="companion-picker">
            {Object.values(COMPANIONS).map((c) => (
              <label key={c.kind} className={`companion-option${kind === c.kind ? ' companion-option--selected' : ''}`}>
                <input
                  type="radio"
                  name={groupName}
                  value={c.kind}
                  checked={kind === c.kind}
                  onChange={() => {
                    update.reset();
                    setKind(c.kind);
                  }}
                />
                <img src={spriteUrl(c.kind)} alt="" className="companion-option__sprite" draggable={false} />
                <span className="companion-option__name">A {c.species}</span>
                <span className="companion-option__blurb">{c.blurb}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <Field label="Their name" errors={error ?? fieldErrors(update.error).companionName}>
          {(a11y) => (
            <input
              {...a11y}
              className="input"
              maxLength={24}
              value={name}
              onChange={(event) => {
                update.reset();
                setName(event.target.value);
              }}
            />
          )}
        </Field>

        <div className="settings-actions">
          <button type="submit" className="btn btn--primary" disabled={update.isPending || !dirty}>
            {update.isPending ? 'Saving…' : 'Save companion'}
          </button>
          <p className="settings-status" role="status">
            {update.isSuccess && !dirty ? `${companion.name} is happy to stay.` : ''}
          </p>
        </div>
        {update.isError && !update.error.issues?.length ? <FormAlert>{update.error.message}</FormAlert> : null}
      </form>

      <fieldset className="picker settings-switches">
        <legend className="field__label">On the island</legend>
        {SWITCHES.map((s) => (
          <label key={s.key} className="switch-row">
            <input
              type="checkbox"
              role="switch"
              className="switch"
              checked={Boolean(settings[s.key])}
              onChange={(event) => toggle.mutate({ [s.key]: event.target.checked })}
            />
            <span className="switch-row__text">
              <span className="switch-row__label">{s.label}</span>
              <span className="field__hint">{s.hint}</span>
            </span>
          </label>
        ))}
        {toggle.isError ? <FormAlert>Couldn't save that. {toggle.error.message}</FormAlert> : null}
      </fieldset>
    </div>
  );
}

// ---------- The island's look ----------

// A little scene for each look, from the island's own tiles: ground, two trees and a scrap of paper.
const LOOK_TREES = { garden: ['tree', 'bush'], forest: ['pine', 'pineSmall'] };

function IslandLook({ settings }) {
  const current = islandThemeOf(settings.islandTheme);
  const setSetting = useSetSetting();
  const groupName = useId();

  return (
    <fieldset className="picker">
      <legend className="field__label">Pick a look for the island and every room</legend>
      <div className="look-picker">
        {THEMES.map((t) => (
          <label key={t.key} className={`look-option${current === t.key ? ' look-option--selected' : ''}`}>
            <input
              type="radio"
              name={groupName}
              value={t.key}
              checked={current === t.key}
              onChange={() => setSetting.mutate({ islandTheme: t.key })}
            />
            <span className={`look-preview look-preview--${t.key}`} aria-hidden="true">
              {LOOK_TREES[t.key].map((tree) => (
                <span key={tree} className={`look-preview__tile look-preview__tile--${tree}`} />
              ))}
              <span className="look-preview__paper" />
            </span>
            <span className="look-option__name">{t.label}</span>
            <span className="look-option__blurb">{t.hint}</span>
          </label>
        ))}
      </div>
      {setSetting.isError ? <FormAlert>Couldn't save that. {setSetting.error.message}</FormAlert> : null}
    </fieldset>
  );
}

// ---------- Support ----------

function SupportContactForm({ settings }) {
  const saved = settings.supportContact ?? '';
  const [value, setValue] = useState(saved);
  const update = useUpdateSettings();
  const dirty = value.trim() !== saved;
  const submit = (event) => {
    event.preventDefault();
    update.mutate({ supportContact: value.trim() || null }, { onSuccess: ({ settings: s }) => setValue(s.supportContact ?? '') });
  };
  return (
    <form className="form settings-form" onSubmit={submit} noValidate>
      <Field
        label="Someone you trust (optional)"
        errors={fieldErrors(update.error).supportContact}
        hint='A name and a way to reach them, like "Sam (sister), 0812 3456 7890". Only you see it.'
      >
        {(a11y) => (
          <input
            {...a11y}
            className="input"
            maxLength={200}
            value={value}
            onChange={(event) => {
              update.reset();
              setValue(event.target.value);
            }}
          />
        )}
      </Field>
      <div className="settings-actions">
        <button type="submit" className="btn btn--primary" disabled={update.isPending || !dirty}>
          {update.isPending ? 'Saving…' : value.trim() || !saved ? 'Save contact' : 'Remove contact'}
        </button>
        <p className="settings-status" role="status">
          {update.isSuccess && !dirty ? (saved ? 'Saved. It will be there when you need it.' : 'Removed.') : ''}
        </p>
      </div>
      {update.isError && !update.error.issues?.length ? <FormAlert>{update.error.message}</FormAlert> : null}
    </form>
  );
}

// ---------- Your collection ----------

function Collection({ timeZone }) {
  const progress = useProgress();
  if (progress.isPending) return <p className="settings-status">Gathering your collection…</p>;
  if (progress.isError) {
    return (
      <FormAlert>
        Couldn't load your collection. {progress.error.message}{' '}
        <button type="button" className="btn btn--secondary btn--small" onClick={() => progress.refetch()}>
          Try again
        </button>
      </FormAlert>
    );
  }
  const badges = collectionBadges(progress.data.achievements);
  return (
    <ul className="collection">
      {badges.map((badge) => (
        <li key={badge.key} className={`badge${badge.earned ? ' badge--earned' : ''}`}>
          <span className="badge__icon" aria-hidden="true">
            {badge.icon}
          </span>
          <span className="badge__title">{badge.title}</span>
          <span className="badge__text">{badge.text}</span>
          {badge.earned && badge.earnedAt ? (
            <span className="badge__date">
              Found {formatEntryDate(dayIn(badge.earnedAt, timeZone))}
            </span>
          ) : null}
          <span className="visually-hidden">{badge.earned ? 'In your collection.' : 'Still to find.'}</span>
        </li>
      ))}
    </ul>
  );
}

/** The calendar day an instant fell on in `timeZone`, as YYYY-MM-DD. */
function dayIn(iso, timeZone) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
}

const EMPTY_PASSWORDS = { currentPassword: '', newPassword: '', confirm: '' };

function PasswordForm({ email }) {
  const [form, setForm] = useState(EMPTY_PASSWORDS);
  const [localErrors, setLocalErrors] = useState({});
  const change = useChangePassword();
  const errors = { ...fieldErrors(change.error), ...localErrors };

  const set = (key) => (event) => {
    if (change.isSuccess) change.reset();
    setForm((f) => ({ ...f, [key]: event.target.value }));
  };

  const submit = (event) => {
    event.preventDefault();
    const next = {};
    if (!form.currentPassword) next.currentPassword = ['Enter your current password'];
    const problems = passwordProblems(form.newPassword);
    if (problems.length) {
      next.newPassword = [`New password still needs: ${problems.map((p) => p.label.toLowerCase()).join(', ')}`];
    } else if (form.newPassword !== form.confirm) next.confirm = ["Passwords don't match"];
    setLocalErrors(next);
    if (Object.keys(next).length) return;

    change.mutate(
      { currentPassword: form.currentPassword, newPassword: form.newPassword },
      { onSuccess: () => setForm(EMPTY_PASSWORDS) },
    );
  };

  return (
    <form className="form settings-form" onSubmit={submit} noValidate>
      {change.isSuccess ? (
        <FormAlert tone="info">
          Password changed. You're still signed in here, and every other browser signed in to your account has been
          signed out.
        </FormAlert>
      ) : null}
      <FormAlert>{change.isError && !change.error.issues.length ? change.error.message : null}</FormAlert>

      {/* Lets password managers file the new password under the right account. */}
      <input type="text" name="username" autoComplete="username" value={email} readOnly hidden />

      <Field label="Current password" errors={errors.currentPassword}>
        {(a11y) => (
          <PasswordInput
            {...a11y}
            autoComplete="current-password"
            value={form.currentPassword}
            onChange={set('currentPassword')}
          />
        )}
      </Field>
      <Field label="New password" errors={errors.newPassword} hint={<PasswordChecklist password={form.newPassword} />}>
        {(a11y) => (
          <PasswordInput {...a11y} autoComplete="new-password" value={form.newPassword} onChange={set('newPassword')} />
        )}
      </Field>
      <Field label="Confirm new password" errors={errors.confirm}>
        {(a11y) => <PasswordInput {...a11y} autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />}
      </Field>
      <div className="settings-actions">
        <button type="submit" className="btn btn--primary" disabled={change.isPending}>
          {change.isPending ? 'Changing password…' : 'Change password'}
        </button>
      </div>
    </form>
  );
}

function ExportData({ timeZone }) {
  const exportData = useExportData();
  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  return (
    <div className="settings-export">
      <button
        type="button"
        className="btn btn--secondary"
        disabled={exportData.isPending}
        onClick={() => exportData.mutate({ fileDate: todayIn(timeZone) })}
      >
        {exportData.isPending ? 'Preparing your file…' : 'Download my data'}
      </button>
      <p className="settings-status" role="status">
        {exportData.isSuccess
          ? `Saved ${exportData.data.fileName} with ${count(exportData.data.counts.entries, 'entry', 'entries')} and ${count(exportData.data.counts.letters, 'letter', 'letters')}.`
          : ''}
      </p>
      {exportData.isError ? <FormAlert>Couldn't prepare the file. {exportData.error.message}</FormAlert> : null}
    </div>
  );
}

export function SettingsPage() {
  const { user, settings } = useOutletContext();
  const { hash } = useLocation();

  // Links like /settings#support (from the support sheet) land on that section.
  useEffect(() => {
    if (!hash) return;
    const section = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!section) return;
    section.scrollIntoView({ block: 'start' });
    const heading = section.querySelector('h2');
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }, [hash]);

  return (
    <section className="page settings">
      <RoomHeader here="Settings" />
      <header className="page__header">
        <h1 className="page__title">Settings</h1>
      </header>

      <SettingsSection id="profile" title="Your profile">
        <div className="settings-stack">
          <PersonaPicker persona={user.persona} />
          <ProfileForm user={user} />
        </div>
      </SettingsSection>

      <SettingsSection id="email" title="Email" intro="For signing in. Any address works, even a made-up one.">
        <EmailForm user={user} />
      </SettingsSection>

      <SettingsSection
        id="password"
        title="Password"
        intro="Changing it signs you out everywhere else, so it's also how to end a session you left open."
      >
        <PasswordForm email={user.email} />
      </SettingsSection>

      <SettingsSection id="time" title="Your time and letters">
        <TimeForm settings={settings} />
      </SettingsSection>

      <SettingsSection
        id="look"
        title="Your island's look"
        intro="Changes the island, its trees and the colours of every room. Your writing stays just as it is."
      >
        <IslandLook settings={settings} />
      </SettingsSection>

      <SettingsSection id="companion" title="Your companion">
        <CompanionSettings settings={settings} />
      </SettingsSection>

      <SettingsSection
        id="support"
        title="Support"
        intro={'When something feels heavy, "Find support" shows ways to reach help. You can add your own person there too.'}
      >
        <SupportContactForm settings={settings} />
      </SettingsSection>

      <SettingsSection
        id="collection"
        title="Your collection"
        intro="Little things you've found along the way, and what each one added to your island."
      >
        <Collection timeZone={settings.timezone} />
      </SettingsSection>

      <SettingsSection
        title="Your data"
        intro="Everything you've written, as one JSON file: entries with their moods and tags, your moods, letters (sealed ones too, in full) and these settings."
      >
        <ExportData timeZone={settings.timezone} />
      </SettingsSection>

      <SettingsSection id="leave" title="Leave the island" intro="Sign out on this browser. Everything stays here for next time.">
        <LeaveIsland />
      </SettingsSection>
    </section>
  );
}
