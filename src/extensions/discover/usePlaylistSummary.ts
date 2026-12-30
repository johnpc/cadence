import { useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { useDiscoverPlaylist } from './discoverQueries';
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

export interface PlaylistSummary {
  /** The playlist's title/cover/creator/following, or null while nothing knows it yet. */
  playlist: DiscoverPlaylist | null;
  /** The server answered: Deezer has no such public playlist. */
  notFound: boolean;
}

/** The playlist's title/cover/creator for its page. Cheapest source first: the
 * card it was opened from (router state), then the cached playlist lists —
 * neither costs a request. Only a cold deep link (fresh tab, nothing cached)
 * asks the plugin for the playlist by id. */
export function usePlaylistSummary(deezerId: string): PlaylistSummary {
  const { state } = useLocation<{ playlist?: DiscoverPlaylist } | undefined>();
  const queryClient = useQueryClient();
  const carried = state?.playlist;
  const known =
    carried && carried.DeezerId === deezerId
      ? carried
      : findCachedPlaylist(
          queryClient.getQueriesData<DiscoverPlaylist[]>({ queryKey: ['discover', 'playlists'] }),
          deezerId,
        );
  const fetched = useDiscoverPlaylist(deezerId, known === null);
  if (known) return { playlist: known, notFound: false };
  return { playlist: fetched.data ?? null, notFound: fetched.isSuccess && fetched.data === null };
}
