import { describe, expect, it } from 'vitest';
import { asShelfItems, offlineJumpBackIn } from './offlineJumpBackIn';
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
const lib: OfflineLibrary = {
  songs: [],
  albums: [group('al1'), group('al2')],
  artists: [group('ar1')],
  audiobooks: [],
  playlists: [group('pl1')],
};

describe('asShelfItems', () => {
  it('tags each group with the kind', () => {
    expect(asShelfItems(lib.albums, 'album')).toEqual([
      { kind: 'album', group: lib.albums[0] },
      { kind: 'album', group: lib.albums[1] },
    ]);
  });
});

describe('offlineJumpBackIn', () => {
  it('orders downloaded collections by most recent play and tags their kind', () => {
    const items = offlineJumpBackIn({ al1: 10, pl1: 30, ar1: 20 }, lib);
    expect(items.map((i) => `${i.kind}:${i.group.id}`)).toEqual([
      'playlist:pl1',
      'artist:ar1',
      'album:al1',
    ]);
  });

  it('drops played ids that are not downloaded and caps at the limit', () => {
    const items = offlineJumpBackIn({ gone: 99, al2: 5, al1: 4, pl1: 3 }, lib, 2);
    expect(items.map((i) => i.group.id)).toEqual(['al2', 'al1']);
  });

  it('is empty with no plays', () => {
    expect(offlineJumpBackIn({}, lib)).toEqual([]);
  });
});
