import { useEffect, useState } from 'react';
import { readIndex } from '../downloads/downloadIndex';
import { onDownloadsChange } from '../downloads/downloadStore';
import { readOfflinePlaylists } from './offlinePlaylistStore';
import { offlinePlaylistsFromCache } from './offlinePlaylistsFromCache';
import { getCachedPlaylistIds, getCachedPlaylistItems } from '../playlists/playlistItemsCache';
import { getCachedPlaylists } from '../playlists/playlistsListCache';
import { buildOfflineLibrary, type OfflineLibrary } from './offlineLibraryData';

/** Every playlist the offline library can reconstruct: the explicitly downloaded
 * ones plus any playlist opened while online whose tracks are cached on disk. */
function knownPlaylists() {
  return offlinePlaylistsFromCache(
    readOfflinePlaylists(),
    getCachedPlaylists() ?? [],
    getCachedPlaylistIds(),
    getCachedPlaylistItems,
  );
}

const build = (): OfflineLibrary => buildOfflineLibrary(readIndex(), knownPlaylists());

/** The iPod-style offline library — albums/artists/playlists/audiobooks/songs
 * derived entirely from local data, as reactive state. Rebuilds on every
 * download add/remove (and playlist save/forget, which ride the same emitter) so
 * the offline browser stays in sync with NO server round-trip. */
export function useOfflineLibrary(): OfflineLibrary {
  const [lib, setLib] = useState<OfflineLibrary>(build);
  useEffect(() => onDownloadsChange(() => setLib(build())), []);
  return lib;
}
