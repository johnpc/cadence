/** Discover's addresses and deep links, as pure functions (shared by the pages,
 * the Search tab's prompt and the tests). */
import type { DiscoverPlaylist } from './discoverTypes';

/** The `?q=` a deep link carries (the Search tab's "Not on Cadence? Add it"). */
export function queryFromSearch(search: string): string {
  return new URLSearchParams(search).get('q') ?? '';
}

/** The Discover deep link for a search query. */
export function discoverSearchPath(query: string): string {
  return `/discover?q=${encodeURIComponent(query.trim())}`;
}

/** The books half of Discover, optionally searching for `query`. */
export function discoverBooksPath(query = ''): string {
  const q = query.trim();
  return q ? `/discover/books?q=${encodeURIComponent(q)}` : '/discover/books';
}

/** A book's own Discover page (by Open Library work key). */
export function discoverBookPath(key: string): string {
  return `/discover/books/${encodeURIComponent(key)}`;
}

/** A Deezer playlist's own Discover page. */
export function discoverPlaylistPath(deezerId: string): string {
  return `/discover/playlist/${encodeURIComponent(deezerId)}`;
}

/** Where a followed playlist opens: its mirrored Jellyfin playlist, else the library. */
export function followedPlaylistPath(
  playlist: Pick<DiscoverPlaylist, 'JellyfinPlaylistId'>,
): string {
  return playlist.JellyfinPlaylistId ? `/playlist/${playlist.JellyfinPlaylistId}` : '/library';
}

/** What a playlist page knows when no card carried the playlist here: just the
 * id, and the song count once coverage answers. */
export function fallbackPlaylist(deezerId: string, total: number | undefined): DiscoverPlaylist {
  return {
    DeezerId: deezerId,
    Title: 'Deezer playlist',
    Picture: null,
    TrackCount: total ?? 0,
    Creator: null,
    Following: false,
    JellyfinPlaylistId: null,
  };
}
