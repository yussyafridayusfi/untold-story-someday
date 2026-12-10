import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import { AuthCard } from '../components/AuthCard.jsx';
import { FormAlert } from '../components/Form.jsx';
import { useVerifyEmail } from '../features/auth/useAuth.js';

/** Where the link in the welcome email lands. Open to everyone: it may be opened on another device. */
export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const verify = useVerifyEmail();
  // A link works once, so it's sent once even when React runs effects twice in development.
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current || !token) return;
    sent.current = true;
    verify.mutate(token);
  }, [token, verify]);

  if (!token || verify.isError) {
    return (
      <AuthCard title="That link didn't work" intro="It may have expired or already been used.">
        <FormAlert>{verify.error?.message ?? 'The link is missing its code. Open it from the email again.'}</FormAlert>
        <p>
          Sign in and use <strong>Send it again</strong> on the reminder at the top of the app to get a new link.
        </p>
        <Link to="/" className="btn btn--primary btn--block">
          Go to the app
        </Link>
      </AuthCard>
    );
  }

  if (verify.isSuccess) {
    return (
      <AuthCard title="Email confirmed" intro="Thank you. Your account is all set.">
        <Link to="/" className="btn btn--primary btn--block">
          Go to the app
        </Link>
      </AuthCard>
    );
  }

  return <AuthCard title="Confirming your email…" intro="Just a moment." />;
}
