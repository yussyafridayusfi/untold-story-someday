import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useMe } from '../features/auth/useAuth.js';
import { sessionEndReason } from '../features/auth/session.js';
import { FullPageStatus } from './FullPageStatus.jsx';

function useApplyTheme(theme) {
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
    else delete root.dataset.theme; // "system": CSS follows prefers-color-scheme
  }, [theme]);
}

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
  useApplyTheme(me.data?.settings?.theme);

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
  return <Outlet context={me.data} />;
}

/** Sign-in and sign-up pages: a signed-in user is sent on to the app. */
export function PublicOnly() {
  const me = useMe();
  const location = useLocation();
  useApplyTheme(undefined);

  if (me.isPending || me.isError) return <MeStatus query={me} />;
  if (me.data) return <Navigate to={location.state?.from ?? '/'} replace />;
  return <Outlet />;
}
