import { Outlet, useLocation, useOutletContext } from 'react-router';
import { VerifyEmailBanner } from './VerifyEmailBanner.jsx';
import { useIdleSignOut } from '../features/auth/useIdleSignOut.js';

function IdleWarning({ secondsLeft, onStay }) {
  if (secondsLeft == null) return null;
  return (
    <div className="idle-warning" role="alert">
      <p>
        You've been inactive for a while. For your privacy you'll be signed out in{' '}
        <strong>{secondsLeft}s</strong>.
      </p>
      <button type="button" className="btn btn--primary btn--small" onClick={onStay}>
        Stay signed in
      </button>
    </div>
  );
}

/**
 * No menu: the island is the map. Every other page is a room, and its RoomHeader is the way back.
 */
export function AppLayout() {
  const me = useOutletContext();
  const location = useLocation();
  const { secondsLeft, staySignedIn } = useIdleSignOut(me.session?.idleMinutes);
  const onIsland = location.pathname === '/';

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <main id="main" className={onIsland ? 'main main--island' : 'main'} tabIndex={-1}>
        <IdleWarning secondsLeft={secondsLeft} onStay={staySignedIn} />
        <VerifyEmailBanner user={me.user} />
        <Outlet context={me} />
      </main>
    </div>
  );
}
