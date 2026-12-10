import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { AuthCard } from '../components/AuthCard.jsx';
import { Field, FormAlert, PasswordInput } from '../components/Form.jsx';
import { forgetLogin, rememberedLogin } from '../features/auth/rememberedLogin.js';
import { useLogin } from '../features/auth/useAuth.js';
import { fieldErrors } from '../lib/api.js';

const END_MESSAGES = {
  idle: 'You were signed out after a few minutes of inactivity. Sign in to pick up where you left off.',
  expired: 'Your session ended. Sign in again to continue.',
};

export function LoginPage() {
  const location = useLocation();
  const signIn = useLogin();
  // After a sign-out the username is filled in, so only the password needs typing.
  const [remembered, setRemembered] = useState(rememberedLogin);
  const [login, setLogin] = useState(remembered);
  const [password, setPassword] = useState('');

  const errors = fieldErrors(signIn.error);
  const notice = !signIn.isError ? END_MESSAGES[location.state?.reason] : null;

  const submit = (e) => {
    e.preventDefault();
    signIn.mutate({ login, password });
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
      <FormAlert>{signIn.isError && !signIn.error.issues.length ? signIn.error.message : null}</FormAlert>

      <form className="form" onSubmit={submit} noValidate>
        <Field label="Username or email" errors={errors.login}>
          {(a11y) => (
            <input
              {...a11y}
              className="input"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={login}
              onChange={(e) => setLogin(e.target.value)}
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
                forgetLogin();
                setRemembered('');
                setLogin('');
              }}
            >
              Use another account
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
        <button type="submit" className="btn btn--primary btn--block" disabled={signIn.isPending}>
          {signIn.isPending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthCard>
  );
}
