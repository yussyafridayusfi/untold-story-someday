import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { AuthCard } from '../components/AuthCard.jsx';
import { Field, FormAlert, PasswordInput } from '../components/Form.jsx';
import { useLogin } from '../features/auth/useAuth.js';
import { fieldErrors } from '../lib/api.js';

const END_MESSAGES = {
  idle: 'You were signed out after a few minutes of inactivity. Sign in to pick up where you left off.',
  expired: 'Your session ended. Sign in again to continue.',
};

export function LoginPage() {
  const location = useLocation();
  const login = useLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const errors = fieldErrors(login.error);
  const notice = !login.isError ? END_MESSAGES[location.state?.reason] : null;

  const submit = (e) => {
    e.preventDefault();
    login.mutate({ email, password });
  };

  return (
    <AuthCard
      title="Welcome back"
      intro="Sign in to write today's entry."
      footer={
        <>
          New here?{' '}
          <Link to="/register" state={location.state}>
            Create an account
          </Link>
        </>
      }
    >
      <FormAlert tone="info">{notice}</FormAlert>
      <FormAlert>{login.isError && !login.error.issues.length ? login.error.message : null}</FormAlert>

      <form className="form" onSubmit={submit} noValidate>
        <Field label="Email" errors={errors.email}>
          {(a11y) => (
            <input
              {...a11y}
              className="input"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </Field>
        <Field label="Password" errors={errors.password}>
          {(a11y) => (
            <PasswordInput
              {...a11y}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>
        <button type="submit" className="btn btn--primary btn--block" disabled={login.isPending}>
          {login.isPending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthCard>
  );
}
