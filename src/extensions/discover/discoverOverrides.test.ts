import { afterEach, describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import {
  discoverOverrides,
  effectiveAvailability,
  effectivePlaylist,
  markArtistAdding,
  markPlaylistFollowing,
  resetDiscoverOverrides,
  useAlbumAvailability,
  useArtistAvailability,
  useEffectivePlaylist,
} from './discoverOverrides';
import type { DiscoverPlaylist } from './discoverTypes';

const playlist: DiscoverPlaylist = {
  DeezerId: '42',
  Title: 'Hits',
  Picture: null,
  TrackCount: 10,
  Creator: null,
  Following: false,
  JellyfinPlaylistId: null,
};

afterEach(() => resetDiscoverOverrides());

describe('discoverOverrides', () => {
  it('an added artist reads BeingAdded unless the server already has it', () => {
    markArtistAdding('Ada Vance');
    const s = discoverOverrides.get();
    expect(effectiveAvailability('NotOnCadence', 'ada vance', s)).toBe('BeingAdded');
    expect(effectiveAvailability('BeingAdded', 'Ada Vance', s)).toBe('BeingAdded');
    expect(effectiveAvailability('OnCadence', 'Ada Vance', s)).toBe('OnCadence');
    expect(effectiveAvailability('NotOnCadence', 'Someone Else', s)).toBe('NotOnCadence');
  });

  it('a followed playlist gains its Jellyfin id; a server-followed one is untouched', () => {
    markPlaylistFollowing('42', 'jf-1');
    const s = discoverOverrides.get();
    expect(effectivePlaylist(playlist, s)).toMatchObject({
      Following: true,
      JellyfinPlaylistId: 'jf-1',
    });
    const already = { ...playlist, Following: true, JellyfinPlaylistId: 'jf-0' };
    expect(effectivePlaylist(already, s)).toBe(already);
    expect(effectivePlaylist({ ...playlist, DeezerId: '7' }, s)).toMatchObject({
      Following: false,
    });
  });

  it('the hooks re-render as the store changes', () => {
    const artist = renderHook(() =>
      useArtistAvailability({ Name: 'Ada Vance', Availability: 'NotOnCadence' }),
    );
    const album = renderHook(() =>
      useAlbumAvailability({ Artist: 'Ada Vance', Availability: 'NotOnCadence' }),
    );
    const pl = renderHook(() => useEffectivePlaylist(playlist));
    expect(artist.result.current).toBe('NotOnCadence');
    expect(album.result.current).toBe('NotOnCadence');
    expect(pl.result.current.Following).toBe(false);
    act(() => {
      markArtistAdding('Ada Vance');
      markPlaylistFollowing('42', 'jf-1');
    });
    expect(artist.result.current).toBe('BeingAdded');
    expect(album.result.current).toBe('BeingAdded');
    expect(pl.result.current.JellyfinPlaylistId).toBe('jf-1');
  });
});
