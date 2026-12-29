import { useEffect } from 'react';
import { useForceOffline } from '../settings/useForceOffline';
import { useReachability } from './useOnlineStatus';
import { offlineReason, type OfflineReason } from './offlineReason';
import { useReachabilityProbe } from './useReachabilityProbe';
import { OFFLINE_SHELL_WARM_DELAY_MS, warmOfflineShell } from './warmOfflineShell';
import { telemetry } from '../../lib/rum';

/**
 * Which shell the signed-in app shows — ONE explicit state:
 * - `streaming`: the normal tabs (Home / Search / Your Library / Books, +Discover).
 * - `offline`: the on-device player (offline Home / downloads-only Search /
 *   Downloads / downloaded Books), amber accent, server never touched.
 * It is `offline` for either reason (see OfflineReason): the user turned Offline
 * mode on, or the server is unreachable. There is no separate "outage" UI — an
 * unreachable server simply means the offline app, until a probe reaches it
 * again (useReachabilityProbe) and the streaming shell comes back by itself.
 */
export type ShellMode = 'streaming' | 'offline';

/** The html class that re-skins the app while the shell is `offline` (amber
 * accent, banner band — see variables.css / offlineBanner.css). */
export const OFFLINE_SHELL_CLASS = 'app-offline';

/** Why the app is offline right now, or null (reactive). */
export function useOfflineReason(): OfflineReason {
  return offlineReason(useForceOffline().forceOffline, useReachability());
}

/** The current shell mode (reactive). */
export function useShellMode(): ShellMode {
  return useOfflineReason() ? 'offline' : 'streaming';
}

/** The shell mode, mirrored onto <html> for the theme, with the "is the server
 * back?" probe running while offline for lack of a connection. Called once, by
 * AppTabs. */
export function useOfflineShell(): ShellMode {
  const reason = useOfflineReason();
  const mode: ShellMode = reason ? 'offline' : 'streaming';
  useReachabilityProbe(reason === 'unreachable');
  useEffect(() => {
    document.documentElement.classList.toggle(OFFLINE_SHELL_CLASS, mode === 'offline');
    // Each entry into the offline shell is counted (opt-in telemetry; it is
    // sent once the server can be reached again).
    if (mode === 'offline') telemetry.track('offline_entered');
    return () => document.documentElement.classList.remove(OFFLINE_SHELL_CLASS);
  }, [mode]);
  // While streaming, fetch the offline shell's chunks so losing the connection
  // can swap shells without the network (see warmOfflineShell).
  useEffect(() => {
    if (mode !== 'streaming') return;
    const timer = setTimeout(() => void warmOfflineShell(), OFFLINE_SHELL_WARM_DELAY_MS);
    return () => clearTimeout(timer);
  }, [mode]);
  return mode;
}
