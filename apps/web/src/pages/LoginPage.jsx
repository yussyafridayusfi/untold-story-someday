import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { AuthCard } from '../components/AuthCard.jsx';
import { Field, FormAlert, PasswordInput } from '../components/Form.jsx';
import { forgetEmail, rememberedEmail } from '../features/auth/rememberedEmail.js';
import { useLogin } from '../features/auth/useAuth.js';
import { fieldErrors } from '../lib/api.js';

const END_MESSAGES = {
  idle: 'You were signed out after a few minutes of inactivity. Sign in to pick up where you left off.',
  expired: 'Your session ended. Sign in again to continue.',
};

export function LoginPage() {
  const location = useLocation();
  const login = useLogin();
  // After a sign-out the email is filled in, so only the password needs typing.
  const [remembered, setRemembered] = useState(rememberedEmail);
  const [email, setEmail] = useState(remembered);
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
              autoFocus={!remembered}
            />
          )}
        </Field>
        {remembered ? (
          <p className="field__hint">
            Not you?{' '}
            <button
              type="button"
              className="link-button"
              onClick={() => {
                forgetEmail();
                setRemembered('');
                setEmail('');
              }}
            >
              Use another email
            </button>
          </p>
        ) : null}
        <Field label="Password" errors={errors.password}>
          {(a11y) => (
            <PasswordInput
              {...a11y}
              autoComplete="current-password"
              required
              autoFocus={Boolean(remembered)}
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
