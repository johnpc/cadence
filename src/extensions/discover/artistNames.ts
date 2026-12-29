/** Artist-name matching for Discover: Deezer, Lidarr and Jellyfin each spell an
 * artist their own way (case, accents, stray whitespace), so "is this the same
 * artist?" compares the shared normalised key (`artistNameKey`). */
import { artistNameKey } from '../../lib/artistName';

/** The comparison key for an artist name. */
export const normalizeArtistName = artistNameKey;

/** Do two spellings name the same artist? */
export function sameArtist(a: string, b: string): boolean {
  const key = normalizeArtistName(a);
  return key.length > 0 && key === normalizeArtistName(b);
}

/** The first item whose `artistName` matches, or undefined. */
export function findByArtistName<T extends { artistName: string }>(
  items: T[],
  name: string,
): T | undefined {
  return items.find((item) => sameArtist(item.artistName, name));
}
