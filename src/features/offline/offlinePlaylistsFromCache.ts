import type { JellyfinItem } from '../../lib/jellyfinTypes';
import type { OfflinePlaylist } from './offlinePlaylistStore';

/**
 * Playlists the offline library can show WITHOUT the user having tapped
 * "download playlist": every playlist opened while online has its track list
 * on disk (playlistItemsCache) and its name in the owned-playlists cache, so
 * any of them whose songs happen to be downloaded is browsable offline. The
 * explicitly downloaded ones (`saved`) win on a clash — they carry the exact
 * order the user downloaded. Playlists whose names are unknown (not owned, or
 * list cache cold) are skipped rather than shown as "Playlist". Pure.
 */
export function offlinePlaylistsFromCache(
  saved: OfflinePlaylist[],
  named: Pick<JellyfinItem, 'Id' | 'Name'>[],
  cachedIds: string[],
  itemsOf: (id: string) => JellyfinItem[] | undefined,
): OfflinePlaylist[] {
  const seen = new Set(saved.map((p) => p.id));
  const nameOf = new Map(named.map((p) => [p.Id, p.Name]));
  const derived: OfflinePlaylist[] = [];
  for (const id of cachedIds) {
    const name = nameOf.get(id);
    if (seen.has(id) || !name) continue;
    const items = itemsOf(id);
    if (!items || items.length === 0) continue;
    derived.push({ id, name, trackIds: items.map((t) => t.Id) });
  }
  return [...saved, ...derived];
}
