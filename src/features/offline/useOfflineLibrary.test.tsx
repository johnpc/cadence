import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useOfflineLibrary } from './useOfflineLibrary';
import { addToIndex } from '../downloads/downloadIndex';
import { saveOfflinePlaylist } from './offlinePlaylistStore';
import { setCachedPlaylistItems } from '../playlists/playlistItemsCache';
import { createItemListCache } from '../../lib/itemListCache';
import { emitDownloadsChange } from '../downloads/downloadEmitter';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const track = (over: Partial<JellyfinItem>): JellyfinItem =>
  ({ Id: over.Id ?? 'x', Name: over.Name ?? 'x', Type: 'Audio', ...over }) as JellyfinItem;

describe('useOfflineLibrary', () => {
  afterEach(() => localStorage.clear());

  it('builds the library from the current index', () => {
    addToIndex(track({ Id: 'a', Album: 'Dune', AlbumId: 'al' }));
    const { result } = renderHook(() => useOfflineLibrary());
    expect(result.current.songs).toHaveLength(1);
    expect(result.current.albums).toHaveLength(1);
  });

  it('rebuilds when a download or playlist changes', () => {
    const { result } = renderHook(() => useOfflineLibrary());
    expect(result.current.songs).toHaveLength(0);
    act(() => addToIndex(track({ Id: 'a', Album: 'Dune', AlbumId: 'al' })));
    act(() => saveOfflinePlaylist({ id: 'p', name: 'Mix', trackIds: ['a'] }));
    expect(result.current.songs).toHaveLength(1);
    expect(result.current.playlists).toHaveLength(1);
  });

  it('shows a playlist opened online (cached) once any of its songs is downloaded', () => {
    // The owned-playlists list cache supplies the name; the items cache the membership.
    createItemListCache('cadence.playlists-list').set('owned', [
      { Id: 'p9', Name: 'Road Trip', Type: 'Playlist' },
    ]);
    setCachedPlaylistItems('p9', [track({ Id: 'a' }), track({ Id: 'b' })]);
    const { result } = renderHook(() => useOfflineLibrary());
    expect(result.current.playlists).toHaveLength(0);
    act(() => {
      addToIndex(track({ Id: 'b', Album: 'Dune', AlbumId: 'al' }));
      emitDownloadsChange(); // the download store emits once the bytes land
    });
    expect(result.current.playlists.map((p) => p.title)).toEqual(['Road Trip']);
    expect(result.current.playlists[0].tracks.map((t) => t.Id)).toEqual(['b']);
  });
});
