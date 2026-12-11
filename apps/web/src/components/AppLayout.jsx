import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useOutletContext } from 'react-router';
import { useLogout } from '../features/auth/useAuth.js';
import { VerifyEmailBanner } from './VerifyEmailBanner.jsx';
import { useIdleSignOut } from '../features/auth/useIdleSignOut.js';

// A short signpost. Memory collection, Memory garden, My emotions and Time capsule live in the
// island's buildings (walk there, or use the place buttons under the map), so they aren't listed here.
const NAV_ITEMS = [
  { to: '/', label: 'My little world', icon: '🏡', end: true },
  { to: '/calls', label: 'Calls you may need', icon: '☎️' },
  { to: '/settings', label: 'Settings', icon: '⚙️' },
];

/** A small pixel arrow pointing at the page you're on. */
function PixelArrow() {
  return (
    <svg className="nav__arrow" width="10" height="12" viewBox="0 0 5 6" aria-hidden="true" shapeRendering="crispEdges">
      <path d="M0 0h2v1h1v1h1v2H3v1H2v1H0z" fill="currentColor" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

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

export function AppLayout() {
  const me = useOutletContext();
  const logout = useLogout();
  const location = useLocation();
  const [navOpen, setNavOpen] = useState(false);
  const menuButton = useRef(null);
  const { secondsLeft, staySignedIn } = useIdleSignOut(me.session?.idleMinutes);
  const onIsland = location.pathname === '/';

  // Close the mobile drawer after navigating.
  useEffect(() => setNavOpen(false), [location.pathname]);

  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setNavOpen(false);
        menuButton.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [navOpen]);

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <header className="topbar">
        <button
          ref={menuButton}
          type="button"
          className="icon-btn"
          aria-label={navOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={navOpen}
          aria-controls="sidebar"
          onClick={() => setNavOpen((open) => !open)}
        >
          <MenuIcon />
        </button>
        <span className="wordmark">untold story, someday</span>
      </header>

      {navOpen ? <div className="scrim" aria-hidden="true" onClick={() => setNavOpen(false)} /> : null}

      <aside id="sidebar" className={`sidebar${navOpen ? ' sidebar--open' : ''}`}>
        <div className="sidebar__brand">
          <span className="wordmark">untold story, someday</span>
        </div>
        <nav aria-label="Main">
          <ul className="nav">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.end} className="nav__link">
                  <PixelArrow />
                  <span className="nav__icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="sidebar__footer">
          <p className="sidebar__user">
            <span className="sidebar__name">{me.user.displayName}</span>
            <span className="sidebar__email">@{me.user.username}</span>
          </p>
          <button
            type="button"
            className="btn btn--ghost btn--small"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
          >
            {logout.isPending ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </aside>

      <main id="main" className={onIsland ? 'main main--island' : 'main'} tabIndex={-1}>
        <IdleWarning secondsLeft={secondsLeft} onStay={staySignedIn} />
        <VerifyEmailBanner user={me.user} />
        {onIsland ? null : (
          <Link to="/" className="back-home">
            <span aria-hidden="true">←</span> Back to my little world
          </Link>
        )}
        <Outlet context={me} />
      </main>
    </div>
  );
}
