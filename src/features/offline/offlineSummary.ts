import type { OfflineLibrary } from './offlineLibraryData';

const count = (n: number, one: string): string | null =>
  n === 0 ? null : `${n} ${n === 1 ? one : one + 's'}`;

/** "12 songs · 3 albums · 1 playlist · 2 audiobooks" — what is on this device,
 * as one line. Empty categories are left out; an empty library yields ''. */
export function offlineSummary(lib: OfflineLibrary): string {
  return [
    count(lib.songs.length, 'song'),
    count(lib.albums.length, 'album'),
    count(lib.playlists.length, 'playlist'),
    count(lib.audiobooks.length, 'audiobook'),
  ]
    .filter((part): part is string => part !== null)
    .join(' · ');
}

/** Whether anything at all is downloaded (music or books). */
export function hasOfflineContent(lib: OfflineLibrary): boolean {
  return lib.songs.length > 0 || lib.audiobooks.length > 0;
}
