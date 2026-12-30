import { describe, expect, it } from 'vitest';
import { createSuggestion, pickerPlaylists, songCountLabel } from './pickerRows';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const pl = (id: string, name: string, fav = false): JellyfinItem => ({
  Id: id,
  Name: name,
  Type: 'Playlist',
  UserData: fav ? { IsFavorite: true } : undefined,
});
const lists = [pl('a', 'Road Trip'), pl('b', 'Chill', true), pl('c', 'Gym Mix')];

describe('pickerPlaylists', () => {
  it('orders favourites, then recently added-to, then the rest when the query is empty', () => {
    const out = pickerPlaylists(lists, { c: 5 }, '');
    expect(out.map((p) => p.Name)).toEqual(
      ['Chill', 'Road Trip', 'Gym Mix'].sort(
        (x, y) =>
          ['Chill', 'Gym Mix', 'Road Trip'].indexOf(x) -
          ['Chill', 'Gym Mix', 'Road Trip'].indexOf(y),
      ),
    );
  });

  it('narrows to names containing the query, case-insensitively, keeping order', () => {
    expect(pickerPlaylists(lists, {}, 'mI').map((p) => p.Name)).toEqual(['Gym Mix']);
    expect(pickerPlaylists(lists, {}, 'i').map((p) => p.Name)).toEqual([
      'Chill',
      'Road Trip',
      'Gym Mix',
    ]);
  });

  it('treats a whitespace-only query as empty', () => {
    expect(pickerPlaylists(lists, {}, '   ')).toHaveLength(3);
  });
});

describe('createSuggestion', () => {
  it('offers the typed name only when nothing matched', () => {
    expect(createSuggestion(' Summer ', [])).toBe('Summer');
    expect(createSuggestion('Chill', [lists[1]])).toBeNull();
    expect(createSuggestion('', [])).toBeNull();
  });
});

describe('songCountLabel', () => {
  it('pluralises and hides an unknown count', () => {
    expect(songCountLabel(1)).toBe('1 song');
    expect(songCountLabel(12)).toBe('12 songs');
    expect(songCountLabel(0)).toBe('0 songs');
    expect(songCountLabel(undefined)).toBe('');
  });
});
