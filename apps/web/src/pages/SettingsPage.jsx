import { useId, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router';
import { Field, FormAlert, PasswordInput } from '../components/Form.jsx';
import { PasswordChecklist } from '../components/PasswordChecklist.jsx';
import { passwordProblems } from '../features/auth/passwordRules.js';
import { USERNAME_HINT, usernameProblem } from '../features/auth/usernameRules.js';
import { useChangePassword, useExportData, useSetTheme, useUpdateSettings } from '../features/settings/useSettings.js';
import { fieldErrors } from '../lib/api.js';
import { todayIn } from '../lib/dates.js';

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

function SettingsSection({ title, intro, children }) {
  const id = useId();
  return (
    <section className="settings-section" aria-labelledby={id}>
      <h2 id={id} className="section-title">
        {title}
      </h2>
      {intro ? <p className="settings-section__intro">{intro}</p> : null}
      {children}
    </section>
  );
}

function ProfileForm({ user, settings }) {
  const saved = {
    displayName: user.displayName,
    username: user.username,
    timezone: settings.timezone,
    defaultLetterEmail: settings.defaultLetterEmail ?? '',
  };
  const [form, setForm] = useState(saved);
  const [localErrors, setLocalErrors] = useState({});
  const update = useUpdateSettings();
  const zones = useTimeZones(form.timezone);
  const device = deviceTimeZone();

  const changes = Object.fromEntries(Object.entries(form).filter(([key, value]) => value !== saved[key]));
  const dirty = Object.keys(changes).length > 0;
  const errors = { ...fieldErrors(update.error), ...localErrors };
  const set = (key) => (event) => {
    update.reset();
    setForm((f) => ({ ...f, [key]: event.target.value }));
  };

  const submit = (event) => {
    event.preventDefault();
    const next = {};
    if (!form.displayName.trim()) next.displayName = ['Tell us what to call you'];
    const nameProblem = usernameProblem(form.username);
    if (nameProblem) next.username = [nameProblem];
    setLocalErrors(next);
    if (Object.keys(next).length || !dirty) return;
    update.mutate(changes, {
      onSuccess: ({ user: savedUser, settings: savedSettings }) =>
        setForm({
          displayName: savedUser.displayName,
          username: savedUser.username,
          timezone: savedSettings.timezone,
          defaultLetterEmail: savedSettings.defaultLetterEmail ?? '',
        }),
    });
  };

  const clock = zoneClock(form.timezone);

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

      <div className="field">
        <span className="field__label">Email</span>
        <p className="settings-readonly">{user.email}</p>
        <p className="field__hint">
          {user.emailVerifiedAt
            ? "Confirmed. You can also sign in with it. It can't be changed yet."
            : 'Not confirmed yet: open the link we emailed you. You can also sign in with it.'}
        </p>
      </div>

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
        hint="Filled in on new letters. Leave it empty to choose each time."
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

      <div className="settings-actions">
        <button type="submit" className="btn btn--primary" disabled={update.isPending || !dirty}>
          {update.isPending ? 'Saving…' : 'Save changes'}
        </button>
        <p className="settings-status" role="status">
          {update.isSuccess && !dirty ? 'Saved.' : ''}
        </p>
      </div>
    </form>
  );
}

const THEMES = [
  { value: 'system', label: 'Match this device' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function ThemePicker({ theme }) {
  const setTheme = useSetTheme();
  const name = useId();
  return (
    <fieldset className="picker">
      <legend className="field__label">Theme</legend>
      <div className="theme-picker">
        {THEMES.map((option) => (
          <label key={option.value} className={`theme-option${theme === option.value ? ' theme-option--selected' : ''}`}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={theme === option.value}
              onChange={() => setTheme.mutate(option.value)}
            />
            <span className={`theme-option__swatch theme-option__swatch--${option.value}`} aria-hidden="true" />
            {option.label}
          </label>
        ))}
      </div>
      <p className="field__hint">Changes as you pick and is saved to your account.</p>
      {setTheme.isError ? <FormAlert>Couldn't save the theme. {setTheme.error.message}</FormAlert> : null}
    </fieldset>
  );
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

  return (
    <section className="page settings">
      <header className="page__header">
        <h1 className="page__title">Settings</h1>
      </header>

      <SettingsSection title="You and your time">
        <ProfileForm user={user} settings={settings} />
      </SettingsSection>

      <SettingsSection title="Appearance">
        <ThemePicker theme={settings.theme} />
      </SettingsSection>

      <SettingsSection
        title="Password"
        intro="Changing it signs you out everywhere else, so it's also how to end a session you left open."
      >
        <PasswordForm email={user.email} />
      </SettingsSection>

      <SettingsSection
        title="Your data"
        intro="Everything you've written, as one JSON file: entries with their moods and tags, your moods, letters (sealed ones too, in full) and these settings."
      >
        <ExportData timeZone={settings.timezone} />
      </SettingsSection>
    </section>
  );
}
