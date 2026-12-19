import { useEffect } from 'react';
import { useForceOffline } from '../settings/useForceOffline';

/**
 * Which shell the signed-in app shows — ONE explicit state, not a boolean read
 * in several places:
 * - `streaming`: the normal tabs (Home / Search / Your Library / Books, +Requests).
 * - `offline`: the on-device player (offline Home / downloads-only Search /
 *   Downloads / downloaded Books), amber accent, server never touched.
 * Only the Settings "Offline mode" preference moves between them. A dropped
 * connection does NOT: a single slow request flipping every tab under the
 * user's thumb would be worse than the outage, so that case keeps the streaming
 * shell plus the offline banner (which offers a one-tap switch into `offline`).
 */
export type ShellMode = 'streaming' | 'offline';

/** The html class that re-skins the app while the shell is `offline` (amber
 * accent, banner band — see variables.css / offlineBanner.css). */
export const OFFLINE_SHELL_CLASS = 'app-offline';

/** The current shell mode (reactive). */
export function useShellMode(): ShellMode {
  return useForceOffline().forceOffline ? 'offline' : 'streaming';
}

/** The shell mode, mirrored onto <html> for the theme. Called once, by AppTabs. */
export function useOfflineShell(): ShellMode {
  const mode = useShellMode();
  useEffect(() => {
    document.documentElement.classList.toggle(OFFLINE_SHELL_CLASS, mode === 'offline');
    return () => document.documentElement.classList.remove(OFFLINE_SHELL_CLASS);
  }, [mode]);
  return mode;
}
