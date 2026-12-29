import { useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import type { DiscoverPlaylist } from './discoverTypes';

/** Pure: the playlist with this Deezer id among cached playlist lists, if any. */
export function findCachedPlaylist(
  lists: Array<[unknown, DiscoverPlaylist[] | undefined]>,
  deezerId: string,
): DiscoverPlaylist | null {
  for (const [, items] of lists) {
    const hit = items?.find((p) => p.DeezerId === deezerId);
    if (hit) return hit;
  }
  return null;
}

/** The playlist's title/cover/creator for its page. The plugin has no
 * by-id playlist endpoint (only lists + coverage), so the page takes the card it
 * was opened from (router state) or finds it in the cached lists; a cold deep
 * link gets neither and falls back to what coverage can tell. */
export function usePlaylistSummary(deezerId: string): DiscoverPlaylist | null {
  const { state } = useLocation<{ playlist?: DiscoverPlaylist } | undefined>();
  const queryClient = useQueryClient();
  const carried = state?.playlist;
  if (carried && carried.DeezerId === deezerId) return carried;
  return findCachedPlaylist(
    queryClient.getQueriesData<DiscoverPlaylist[]>({ queryKey: ['discover', 'playlists'] }),
    deezerId,
  );
}
