import type { Reachability } from '../../lib/reachabilityStore';

/**
 * Why the app is offline right now — ONE explicit state, derived from the two
 * inputs instead of a boolean pair read inline:
 * - `forced`: the user turned Offline mode on in Settings (stays until they
 *   turn it off; nothing touches the server).
 * - `unreachable`: the server is confirmed unreachable (a request failed or
 *   the browser went offline) — the SAME offline shell, left automatically as
 *   soon as a probe reaches the server again.
 * - `null`: online, or the launch `pending` window before the first request
 *   has had a chance to land (so a cold start never flashes offline).
 */
export type OfflineReason = 'forced' | 'unreachable' | null;

export function offlineReason(forceOffline: boolean, reachability: Reachability): OfflineReason {
  if (forceOffline) return 'forced';
  return reachability === 'offline' ? 'unreachable' : null;
}
