import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { AuthCard } from '../components/AuthCard.jsx';
import { Field, FormAlert, PasswordInput } from '../components/Form.jsx';
import { PasswordChecklist } from '../components/PasswordChecklist.jsx';
import { passwordProblems } from '../features/auth/passwordRules.js';
import { useRegister } from '../features/auth/useAuth.js';
import { USERNAME_HINT, usernameProblem } from '../features/auth/usernameRules.js';
import { fieldErrors } from '../lib/api.js';

function browserTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

export function RegisterPage() {
  const location = useLocation();
  const register = useRegister();
  const [form, setForm] = useState({ displayName: '', username: '', email: '', password: '', confirm: '' });
  const [localErrors, setLocalErrors] = useState({});

  const serverErrors = fieldErrors(register.error);
  const errors = { ...serverErrors, ...localErrors };
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    const next = {};
    if (!form.displayName.trim()) next.displayName = ['Tell us what to call you'];
    const nameProblem = usernameProblem(form.username);
    if (nameProblem) next.username = [nameProblem];
    if (!form.email.trim()) next.email = ['Email is required'];
    const problems = passwordProblems(form.password);
    if (problems.length) next.password = [`Password still needs: ${problems.map((p) => p.label.toLowerCase()).join(', ')}`];
    else if (form.password !== form.confirm) next.confirm = ["Passwords don't match"];
    setLocalErrors(next);
    if (Object.keys(next).length) return;

    register.mutate({
      displayName: form.displayName,
      username: form.username,
      email: form.email,
      password: form.password,
      timezone: browserTimeZone(),
    });
  };

  return (
    <AuthCard
      title="Create your little world"
      intro="This is your little world. Only you know what you're going through, and only you will ever see what you keep here."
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
        <Field
          label="What should we call you?"
          errors={errors.displayName}
          hint="Any name you like. It doesn't have to be your real one."
        >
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
          label="Email"
          errors={errors.email}
          hint="Only for signing in. It doesn't have to be a real one (something like me@example.com works), and we won't send it anything."
        >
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
