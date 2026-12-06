import { describe, expect, it } from 'vitest';
import { isWanted } from './wantToRead';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const book = (fav?: boolean): Book => {
  const item = {
    Id: 'a',
    Name: 'A',
    Type: 'AudioBook',
    UserData: { IsFavorite: fav },
  } as JellyfinItem;
  return { id: 'a', title: 'A', book: item, parts: [item] };
};

describe('isWanted', () => {
  it('is true only when the first part is a favorite', () => {
    expect(isWanted(book(true))).toBe(true);
    expect(isWanted(book(false))).toBe(false);
    expect(isWanted(book(undefined))).toBe(false);
  });
});
