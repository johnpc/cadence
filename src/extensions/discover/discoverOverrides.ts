/** What the user just did on Discover, so every card agrees before the server
 * catches up: an artist added (by name — an album add adds its artist, so all
 * that artist's cards flip to "Being added") and playlists followed (with the
 * mirrored Jellyfin playlist id, so the card's Open works immediately). One
 * module store (`createStore`), read with `useStore`; it lives for the session.
 * Books added via BookGrab share the store (books/bookOverrides). */
import { createStore, useStore } from '../../lib/store';
import { normalizeArtistName } from './artistNames';
import type {
  Availability,
  DiscoverAlbum,
  DiscoverArtist,
  DiscoverPlaylist,
} from './discoverTypes';

interface Overrides {
  /** Normalised artist name → being added. */
  adding: Record<string, true>;
  /** Deezer playlist id → the Jellyfin playlist created by Follow. */
  following: Record<string, string>;
  /** Normalised "title|author" (books/bookKey) → a BookGrab download queued. */
  addingBooks: Record<string, true>;
}

const EMPTY: Overrides = { adding: {}, following: {}, addingBooks: {} };

export const discoverOverrides = createStore<Overrides>(EMPTY);

/** Remember that an artist (and thus its albums) is being added. */
export function markArtistAdding(name: string): void {
  const key = normalizeArtistName(name);
  discoverOverrides.update((s) => ({ ...s, adding: { ...s.adding, [key]: true } }));
}

/** Remember that a playlist is now followed. */
export function markPlaylistFollowing(deezerId: string, playlistId: string): void {
  discoverOverrides.update((s) => ({
    ...s,
    following: { ...s.following, [deezerId]: playlistId },
  }));
}

/** Tests only. */
export function resetDiscoverOverrides(): void {
  discoverOverrides.set(EMPTY);
}

/** Pure: the availability to show, given the server's and the session's adds. */
export function effectiveAvailability(
  server: Availability,
  artist: string,
  overrides: Overrides,
): Availability {
  if (server === 'OnCadence') return server;
  return overrides.adding[normalizeArtistName(artist)] ? 'BeingAdded' : server;
}

/** Pure: the playlist with the session's Follow applied. */
export function effectivePlaylist(
  playlist: DiscoverPlaylist,
  overrides: Overrides,
): DiscoverPlaylist {
  const followed = overrides.following[playlist.DeezerId];
  if (!followed || playlist.Following) return playlist;
  return { ...playlist, Following: true, JellyfinPlaylistId: followed };
}

/** React: an artist's availability with this session's adds applied. */
export function useArtistAvailability(artist: Pick<DiscoverArtist, 'Name' | 'Availability'>) {
  const overrides = useStore(discoverOverrides);
  return effectiveAvailability(artist.Availability, artist.Name, overrides);
}

/** React: an album's availability (follows its artist) with the session's adds. */
export function useAlbumAvailability(album: Pick<DiscoverAlbum, 'Artist' | 'Availability'>) {
  const overrides = useStore(discoverOverrides);
  return effectiveAvailability(album.Availability, album.Artist, overrides);
}

/** React: a playlist with this session's Follows applied. */
export function useEffectivePlaylist(playlist: DiscoverPlaylist): DiscoverPlaylist {
  const overrides = useStore(discoverOverrides);
  return effectivePlaylist(playlist, overrides);
}
