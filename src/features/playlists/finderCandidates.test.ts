import { describe, expect, it } from 'vitest';
import { songCandidates, addStateFor } from './finderCandidates';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const song = (id: string): JellyfinItem => ({ Id: id, Name: id, Type: 'Audio' });

describe('songCandidates', () => {
  it('keeps only songs — albums, artists and playlists cannot be added as a row', () => {
    const out = songCandidates([
      song('s1'),
      { Id: 'al', Name: 'Album', Type: 'MusicAlbum' },
      { Id: 'ar', Name: 'Artist', Type: 'MusicArtist' },
      { Id: 'pl', Name: 'List', Type: 'Playlist' },
      song('s2'),
    ]);
    expect(out.map((t) => t.Id)).toEqual(['s1', 's2']);
  });

  it('de-dupes by id and caps to the limit', () => {
    const out = songCandidates([song('a'), song('a'), song('b'), song('c')], 2);
    expect(out.map((t) => t.Id)).toEqual(['a', 'b']);
  });

  it('skips items without an id', () => {
    expect(songCandidates([{ Id: '', Name: 'x', Type: 'Audio' }])).toEqual([]);
  });
});

describe('addStateFor', () => {
  it('reads in-playlist from the server list, added from this visit, else addable', () => {
    const existing = new Set(['have']);
    const added = new Set(['just']);
    expect(addStateFor(song('have'), existing, added)).toBe('in-playlist');
    expect(addStateFor(song('just'), existing, added)).toBe('added');
    expect(addStateFor(song('new'), existing, added)).toBe('addable');
  });

  it('the server list wins once the refetch lands', () => {
    expect(addStateFor(song('x'), new Set(['x']), new Set(['x']))).toBe('in-playlist');
  });
});
