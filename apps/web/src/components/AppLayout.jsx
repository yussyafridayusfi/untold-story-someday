import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useOutletContext } from 'react-router';
import { useLogout } from '../features/auth/useAuth.js';
import { VerifyEmailBanner } from './VerifyEmailBanner.jsx';
import { useIdleSignOut } from '../features/auth/useIdleSignOut.js';

// Named after the places on the island.
const NAV_ITEMS = [
  { to: '/', label: 'My little world', icon: '🏡', end: true },
  { to: '/journal', label: 'Memory collection', icon: '📖' },
  { to: '/calendar', label: 'Memory garden', icon: '🌷' },
  { to: '/moods', label: 'My emotions', icon: '🎨' },
  { to: '/letters', label: 'Time capsule', icon: '💌' },
  { to: '/settings', label: 'Settings', icon: '⚙️' },
];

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

      <main id="main" className={location.pathname === '/' ? 'main main--island' : 'main'} tabIndex={-1}>
        <IdleWarning secondsLeft={secondsLeft} onStay={staySignedIn} />
        <VerifyEmailBanner user={me.user} />
        <Outlet context={me} />
      </main>
    </div>
  );
}
