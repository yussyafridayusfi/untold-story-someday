import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, onApiActivity } from '../../lib/api.js';
import { setAccount } from './useAuth.js';
import { markSessionEnded } from './session.js';

const WARN_BEFORE_MS = 60_000;
const CHECK_EVERY_MS = 1_000;

/**
 * Mirrors the server's sliding idle timeout on the client: any successful API call resets it.
 * Comparing timestamps (instead of one long setTimeout) stays correct after the laptop sleeps.
 * Returns the seconds left once inside the warning window, otherwise null.
 */
export function useIdleSignOut(idleMinutes) {
  const queryClient = useQueryClient();
  const lastActivity = useRef(Date.now());
  const [secondsLeft, setSecondsLeft] = useState(null);
  // The API only re-issues the cookie once it is 30s old, so its expiry can trail our last call
  // by up to 30s. Signing out 30s early keeps us from ever showing a page the server already ended.
  const idleMs = Math.max(30_000, (idleMinutes ?? 5) * 60_000 - 30_000);

  useEffect(() => onApiActivity(() => (lastActivity.current = Date.now())), []);

  useEffect(() => {
    const tick = () => {
      const remaining = idleMs - (Date.now() - lastActivity.current);
      if (remaining <= 0) {
        markSessionEnded('idle');
        setAccount(queryClient, null);
        return;
      }
      setSecondsLeft(remaining <= Math.min(WARN_BEFORE_MS, idleMs / 2) ? Math.ceil(remaining / 1000) : null);
    };
    const timer = setInterval(tick, CHECK_EVERY_MS);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', tick);
    };
  }, [idleMs, queryClient]);

  // Any authenticated request slides the server session; /auth/me is the cheapest one.
  const staySignedIn = useCallback(() => api('/auth/me').catch(() => {}), []);

  return { secondsLeft, staySignedIn };
}
