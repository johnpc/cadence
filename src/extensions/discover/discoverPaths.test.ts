import { describe, expect, it } from 'vitest';
import {
  discoverBookPath,
  discoverBooksPath,
  discoverPlaylistPath,
  discoverSearchPath,
  fallbackPlaylist,
  followedPlaylistPath,
  queryFromSearch,
} from './discoverPaths';

describe('discoverPaths', () => {
  it('reads and writes the ?q= deep link', () => {
    expect(queryFromSearch('?q=boy%20genius')).toBe('boy genius');
    expect(queryFromSearch('')).toBe('');
    expect(discoverSearchPath(' boy genius ')).toBe('/discover?q=boy%20genius');
  });

  it('builds the books half’s paths, keys verbatim but URL-safe', () => {
    expect(discoverBooksPath()).toBe('/discover/books');
    expect(discoverBooksPath('  ')).toBe('/discover/books');
    expect(discoverBooksPath(' salt road ')).toBe('/discover/books?q=salt%20road');
    expect(discoverBookPath('hc:101')).toBe('/discover/books/hc%3A101');
    expect(discoverBookPath('ol:OL2W')).toBe('/discover/books/ol%3AOL2W');
  });

  it('builds the playlist page and followed-playlist paths', () => {
    expect(discoverPlaylistPath('12 3')).toBe('/discover/playlist/12%203');
    expect(followedPlaylistPath({ JellyfinPlaylistId: 'jf-1' })).toBe('/playlist/jf-1');
    expect(followedPlaylistPath({ JellyfinPlaylistId: null })).toBe('/library');
  });

  it('the fallback playlist carries the id and the song count coverage knows', () => {
    expect(fallbackPlaylist('9', 12)).toMatchObject({
      DeezerId: '9',
      Title: 'Deezer playlist',
      TrackCount: 12,
      Following: false,
    });
    expect(fallbackPlaylist('9', undefined).TrackCount).toBe(0);
  });
});
