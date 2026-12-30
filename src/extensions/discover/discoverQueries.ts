/** Discover's server state, all through react-query (no fetches in components).
 * Every hook returns the pieces LoadState needs: data, isLoading, isError, refetch. */
import { useQuery } from '@tanstack/react-query';
import { useDebounced } from '../../lib/useDebounced';
import { isExtensionEnabled } from '../flags';
import {
  fetchDiscoverPlaylist,
  getDiscoverPlaylists,
  getNewReleases,
  getPlaylistCoverage,
  getTrending,
} from './discoverApi';
import { searchDiscoverArtists } from './discoverSearch';

const MINUTE = 60_000;

export const discoverKeys = {
  trending: ['discover', 'trending'] as const,
  newReleases: ['discover', 'new-releases'] as const,
  playlists: (q: string) => ['discover', 'playlists', q] as const,
  playlist: (deezerId: string) => ['discover', 'playlist', deezerId] as const,
  coverage: (deezerId: string) => ['discover', 'coverage', deezerId] as const,
  artists: (q: string) => ['discover', 'artists', q] as const,
};

/** Is `q` long enough to search for? */
export const isSearchable = (q: string): boolean => q.trim().length > 1;

export function useTrending() {
  return useQuery({
    queryKey: discoverKeys.trending,
    queryFn: getTrending,
    staleTime: 10 * MINUTE,
  });
}

export function useNewReleases() {
  return useQuery({
    queryKey: discoverKeys.newReleases,
    queryFn: getNewReleases,
    staleTime: 30 * MINUTE,
  });
}

/** Playlists to follow (charts when `q` is empty, else a search). */
export function useDiscoverPlaylists(q = '', enabled = true) {
  return useQuery({
    queryKey: discoverKeys.playlists(q.trim()),
    queryFn: () => getDiscoverPlaylists(q),
    enabled,
    staleTime: 10 * MINUTE,
  });
}

/** One playlist by id — the cold-deep-link fallback, so callers enable it only
 * when no card or cached list already knows the playlist. `data` is null when
 * Deezer has no such public playlist. */
export function useDiscoverPlaylist(deezerId: string, enabled: boolean) {
  return useQuery({
    queryKey: discoverKeys.playlist(deezerId),
    queryFn: () => fetchDiscoverPlaylist(deezerId),
    enabled: enabled && deezerId.length > 0,
    staleTime: 5 * MINUTE,
  });
}

/** A playlist's coverage — heavy on the server, so callers enable it lazily
 * (when the card scrolls into view, or on the playlist page). */
export function usePlaylistCoverage(deezerId: string, enabled: boolean) {
  return useQuery({
    queryKey: discoverKeys.coverage(deezerId),
    queryFn: () => getPlaylistCoverage(deezerId),
    enabled: enabled && deezerId.length > 0,
    staleTime: 5 * MINUTE,
  });
}

/** Artists matching `q` (Lidarr), decorated with their on-Cadence status. Only
 * where the Lidarr proxy is on — without it there is nothing to add. */
export function useDiscoverArtistSearch(q: string) {
  const enabled = isSearchable(q) && isExtensionEnabled('requests');
  return useQuery({
    queryKey: discoverKeys.artists(q.trim()),
    queryFn: () => searchDiscoverArtists(q.trim()),
    enabled,
    staleTime: 5 * MINUTE,
  });
}

/** The search box's value, settled: debounced and trimmed. */
export function useSettledQuery(query: string): string {
  return useDebounced(query, 400).trim();
}
