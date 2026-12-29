/** Discover's artist search: Lidarr (MusicBrainz) finds artists whether or not
 * they are on Cadence; each result is then decorated with its availability —
 * OnCadence when Jellyfin has an artist of exactly that name, BeingAdded when
 * Lidarr already tracks it, else NotOnCadence. The decoration is a pure
 * function over the three answers so it is tested without a network. */
import { findArtistByName } from '../../lib/jellyfinArtists';
import { getLibraryArtistIds, searchArtists } from '../requests/lidarrApi';
import type { LidarrArtist } from '../requests/lidarrTypes';
import type { DiscoverArtist } from './discoverTypes';

/** Pure: a Lidarr result as a Discover artist card. */
export function decorateArtist(
  artist: LidarrArtist,
  onCadenceId: string | null,
  trackedIds: Set<string>,
): DiscoverArtist {
  const availability = onCadenceId
    ? 'OnCadence'
    : trackedIds.has(artist.foreignArtistId)
      ? 'BeingAdded'
      : 'NotOnCadence';
  return {
    DeezerId: artist.foreignArtistId,
    Name: artist.artistName,
    Picture: artist.remotePoster ?? null,
    Availability: availability,
    JellyfinArtistId: onCadenceId,
  };
}

/** The Jellyfin artist id for a name, or null — a failed lookup counts as "not
 * on Cadence" rather than failing the whole search. */
async function onCadenceId(name: string): Promise<string | null> {
  try {
    return (await findArtistByName(name))?.Id ?? null;
  } catch {
    return null;
  }
}

/** Search artists to add, decorated with where each stands on Cadence. */
export async function searchDiscoverArtists(term: string, limit = 8): Promise<DiscoverArtist[]> {
  const matches = (await searchArtists(term)).slice(0, limit);
  if (matches.length === 0) return [];
  const [tracked, ids] = await Promise.all([
    getLibraryArtistIds().catch(() => new Set<string>()),
    Promise.all(matches.map((m) => onCadenceId(m.artistName))),
  ]);
  return matches.map((m, i) => decorateArtist(m, ids[i], tracked));
}
