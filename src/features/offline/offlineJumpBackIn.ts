import type { RecentPlays } from '../library/recentPlays';
import type { OfflineLibrary } from './offlineLibraryData';
import type { OfflineGroup } from './offlineGroups';

/** One offline collection with the route kind its tile opens. */
export interface OfflineShelfItem {
  kind: 'playlist' | 'album' | 'artist';
  group: OfflineGroup;
}

/** Tag every group of one category with its kind, for a shelf. */
export const asShelfItems = (
  groups: OfflineGroup[],
  kind: OfflineShelfItem['kind'],
): OfflineShelfItem[] => groups.map((group) => ({ kind, group }));

/**
 * The offline home's "Jump back in": the downloaded playlists / albums /
 * artists the user played most recently, newest first — the same local
 * recent-plays store Home's shelf uses, but resolved against the DOWNLOADED
 * groups instead of the server, so it needs no connection. Ids the user played
 * that aren't downloaded are simply absent. Pure, for unit tests.
 */
export function offlineJumpBackIn(
  plays: RecentPlays,
  lib: OfflineLibrary,
  limit = 10,
): OfflineShelfItem[] {
  const byId = new Map<string, OfflineShelfItem>();
  for (const item of [
    ...asShelfItems(lib.playlists, 'playlist'),
    ...asShelfItems(lib.albums, 'album'),
    ...asShelfItems(lib.artists, 'artist'),
  ]) {
    if (!byId.has(item.group.id)) byId.set(item.group.id, item);
  }
  return Object.entries(plays)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => byId.get(id))
    .filter((item): item is OfflineShelfItem => item !== undefined)
    .slice(0, limit);
}
