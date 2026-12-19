import { useMemo, useSyncExternalStore } from 'react';
import { getRecentPlays, subscribeRecentPlays } from '../library/recentPlays';
import { offlineJumpBackIn, type OfflineShelfItem } from './offlineJumpBackIn';
import type { OfflineLibrary } from './offlineLibraryData';

/** The offline "Jump back in" items as reactive state: re-derives whenever the
 * user plays a collection (recent-plays store) or the library changes. The
 * store re-parses localStorage on every read, so the snapshot is its serialised
 * form (referentially stable for an unchanged value, as useSyncExternalStore
 * requires), parsed back once per change. */
export function useOfflineRecents(lib: OfflineLibrary): OfflineShelfItem[] {
  const raw = useSyncExternalStore(subscribeRecentPlays, () => JSON.stringify(getRecentPlays()));
  return useMemo(() => offlineJumpBackIn(JSON.parse(raw), lib), [raw, lib]);
}
