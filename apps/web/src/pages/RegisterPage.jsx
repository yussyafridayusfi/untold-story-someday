import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { AuthCard } from '../components/AuthCard.jsx';
import { Field, FormAlert, PasswordInput } from '../components/Form.jsx';
import { PASSWORD_RULES, passwordProblems } from '../features/auth/passwordRules.js';
import { useRegister } from '../features/auth/useAuth.js';
import { fieldErrors } from '../lib/api.js';

function browserTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

function PasswordChecklist({ password }) {
  return (
    <ul className="checklist" aria-label="Password requirements">
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(password);
        return (
          <li key={rule.id} className={met ? 'checklist__item checklist__item--met' : 'checklist__item'}>
            <span className="checklist__mark" aria-hidden="true">
              {met ? '✓' : '·'}
            </span>
            {rule.label}
            <span className="visually-hidden">{met ? ' (done)' : ' (not yet)'}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function RegisterPage() {
  const location = useLocation();
  const register = useRegister();
  const [form, setForm] = useState({ displayName: '', email: '', password: '', confirm: '' });
  const [localErrors, setLocalErrors] = useState({});

  const serverErrors = fieldErrors(register.error);
  const errors = { ...serverErrors, ...localErrors };
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    const next = {};
    if (!form.displayName.trim()) next.displayName = ['Tell us what to call you'];
    if (!form.email.trim()) next.email = ['Email is required'];
    const problems = passwordProblems(form.password);
    if (problems.length) next.password = [`Password still needs: ${problems.map((p) => p.label.toLowerCase()).join(', ')}`];
    else if (form.password !== form.confirm) next.confirm = ["Passwords don't match"];
    setLocalErrors(next);
    if (Object.keys(next).length) return;

    register.mutate({
      displayName: form.displayName,
      email: form.email,
      password: form.password,
      timezone: browserTimeZone(),
    });
  };

  return (
    <AuthCard
      title="Create your account"
      intro="Your entries and letters are private to you."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" state={location.state}>
            Sign in
          </Link>
        </>
      }
    >
      <FormAlert>{register.isError && !register.error.issues.length ? register.error.message : null}</FormAlert>

      <form className="form" onSubmit={submit} noValidate>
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
        <Field label="Email" errors={errors.email}>
          {(a11y) => (
            <input {...a11y} className="input" type="email" autoComplete="email" value={form.email} onChange={set('email')} />
          )}
        </Field>
        <Field label="Password" errors={errors.password} hint={<PasswordChecklist password={form.password} />}>
          {(a11y) => (
            <PasswordInput {...a11y} autoComplete="new-password" value={form.password} onChange={set('password')} />
          )}
        </Field>
        <Field label="Confirm password" errors={errors.confirm}>
          {(a11y) => (
            <PasswordInput {...a11y} autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
          )}
        </Field>
        <button type="submit" className="btn btn--primary btn--block" disabled={register.isPending}>
          {register.isPending ? 'Creating your account…' : 'Create account'}
        </button>
      </form>
    </AuthCard>
  );
}
