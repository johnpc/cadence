import type { Reachability } from '../../lib/reachabilityStore';

/**
 * What the top banner says — ONE explicit state derived from the two inputs,
 * instead of a boolean pair read inline:
 * - `hidden`: streaming and the server is reachable (or not yet probed — the
 *   launch `pending` window never flashes the banner).
 * - `outage`: streaming shell, but the server is confirmed unreachable → point at
 *   the downloads and offer the switch into Offline mode.
 * - `offline-mode`: the user turned Offline mode on → say so, point at Settings.
 */
export type OfflineBannerState = 'hidden' | 'outage' | 'offline-mode';

export function offlineBannerState(
  forceOffline: boolean,
  reachability: Reachability,
): OfflineBannerState {
  if (forceOffline) return 'offline-mode';
  return reachability === 'offline' ? 'outage' : 'hidden';
}
