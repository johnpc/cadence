import { describe, expect, it } from 'vitest';
import { hasOfflineContent, offlineSummary } from './offlineSummary';
import type { OfflineLibrary } from './offlineLibraryData';
import type { OfflineGroup } from './offlineGroups';

const group = (id: string): OfflineGroup => ({
  id,
  title: id,
  subtitle: '',
  tracks: [],
  art: { Id: id } as never,
  round: false,
});
const lib = (over: Partial<OfflineLibrary>): OfflineLibrary => ({
  songs: [],
  albums: [],
  artists: [],
  audiobooks: [],
  playlists: [],
  ...over,
});

describe('offlineSummary', () => {
  it('lists the non-empty categories with singular/plural counts', () => {
    const l = lib({
      songs: [{ Id: 'a' }, { Id: 'b' }] as never,
      albums: [group('al')],
      audiobooks: [{ id: 'bk' }, { id: 'bk2' }] as never,
    });
    expect(offlineSummary(l)).toBe('2 songs · 1 album · 2 audiobooks');
  });

  it('includes playlists and is empty for an empty library', () => {
    expect(offlineSummary(lib({ songs: [{ Id: 'a' }] as never, playlists: [group('p')] }))).toBe(
      '1 song · 1 playlist',
    );
    expect(offlineSummary(lib({}))).toBe('');
  });
});

describe('hasOfflineContent', () => {
  it('is true with songs or books, false with neither', () => {
    expect(hasOfflineContent(lib({}))).toBe(false);
    expect(hasOfflineContent(lib({ songs: [{ Id: 'a' }] as never }))).toBe(true);
    expect(hasOfflineContent(lib({ audiobooks: [{ id: 'b' }] as never }))).toBe(true);
  });
});
