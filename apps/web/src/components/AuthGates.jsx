import { Navigate, Outlet, useLocation } from 'react-router';
import { useMe } from '../features/auth/useAuth.js';
import { sessionEndReason } from '../features/auth/session.js';
import { FullPageStatus } from './FullPageStatus.jsx';

function MeStatus({ query }) {
  if (query.isPending) return <FullPageStatus kind="loading" message="Opening your journal…" />;
  return (
    <FullPageStatus
      kind="error"
      message={query.error?.message ?? 'Something went wrong while loading your account.'}
      onRetry={() => query.refetch()}
    />
  );
}

/** Renders child routes only for a signed-in user; otherwise sends them to /login and back afterwards. */
export function RequireAuth() {
  const me = useMe();
  const location = useLocation();

  if (me.isPending || me.isError) return <MeStatus query={me} />;
  if (!me.data) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search, reason: sessionEndReason() }}
      />
    );
  }
  // Everyone meets their companion once before anything else.
  const needsWelcome = !me.data.settings?.companionKind;
  if (needsWelcome && location.pathname !== '/welcome') return <Navigate to="/welcome" replace />;
  if (!needsWelcome && location.pathname === '/welcome') return <Navigate to="/" replace />;
  return <Outlet context={me.data} />;
}

/** Sign-in and sign-up pages: a signed-in user is sent on to the app. */
export function PublicOnly() {
  const me = useMe();
  const location = useLocation();

  if (me.isPending || me.isError) return <MeStatus query={me} />;
  if (me.data) return <Navigate to={location.state?.from ?? '/'} replace />;
  return <Outlet />;
}
