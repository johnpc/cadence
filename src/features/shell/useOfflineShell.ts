import { useEffect } from 'react';
import { useForceOffline } from '../settings/useForceOffline';

/** The html class that re-skins the app while Offline mode is on (amber accent,
 * see variables.css) — a constant cue that this is the on-device player, not
 * the streaming app. */
export const OFFLINE_SHELL_CLASS = 'app-offline';

/**
 * Whether the shell should be the OFFLINE shell: Offline mode forced in
 * Settings. Only the forced preference swaps the shell — a dropped connection
 * keeps the normal tabs (with the offline banner), because a single slow
 * request flipping every tab under the user's thumb would be worse than the
 * outage. The banner offers a one-tap switch into the forced mode instead.
 * Also mirrors the state onto <html> for the theme.
 */
export function useOfflineShell(): boolean {
  const { forceOffline } = useForceOffline();
  useEffect(() => {
    document.documentElement.classList.toggle(OFFLINE_SHELL_CLASS, forceOffline);
    return () => document.documentElement.classList.remove(OFFLINE_SHELL_CLASS);
  }, [forceOffline]);
  return forceOffline;
}
