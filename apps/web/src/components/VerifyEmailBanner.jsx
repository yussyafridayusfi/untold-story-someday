import { useState } from 'react';
import { useResendVerification } from '../features/auth/useAuth.js';

const HIDE_KEY = 'untold:verify-banner-hidden';

/** A gentle reminder for accounts that haven't opened the confirmation link yet. "Later" hides it for this visit. */
export function VerifyEmailBanner({ user }) {
  const resend = useResendVerification();
  const [hidden, setHidden] = useState(() => {
    try {
      return sessionStorage.getItem(HIDE_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (user.emailVerifiedAt || hidden) return null;

  const hide = () => {
    setHidden(true);
    try {
      sessionStorage.setItem(HIDE_KEY, '1');
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="verify-banner" role="status">
      <p className="verify-banner__text">
        {resend.isSuccess ? (
          <>A new link is on its way to <strong>{user.email}</strong>.</>
        ) : (
          <>
            Please confirm your email: we sent a link to <strong>{user.email}</strong>.
          </>
        )}
        {resend.isError ? <span className="verify-banner__error"> {resend.error.message}</span> : null}
      </p>
      <div className="verify-banner__actions">
        {!resend.isSuccess ? (
          <button
            type="button"
            className="btn btn--secondary btn--small"
            onClick={() => resend.mutate()}
            disabled={resend.isPending}
          >
            {resend.isPending ? 'Sending…' : 'Send it again'}
          </button>
        ) : null}
        <button type="button" className="btn btn--ghost btn--small" onClick={hide}>
          Later
        </button>
      </div>
    </div>
  );
}
