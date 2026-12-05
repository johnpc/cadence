import { describe, expect, it } from 'vitest';
import { isWanted } from './wantToRead';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const book = (likes?: boolean | null): Book => {
  const item = {
    Id: 'a',
    Name: 'A',
    Type: 'AudioBook',
    UserData: { Likes: likes },
  } as JellyfinItem;
  return { id: 'a', title: 'A', book: item, parts: [item] };
};

describe('isWanted', () => {
  it('is true only for an explicit thumbs-up on the first part', () => {
    expect(isWanted(book(true))).toBe(true);
    expect(isWanted(book(false))).toBe(false);
    expect(isWanted(book(null))).toBe(false);
    expect(isWanted(book(undefined))).toBe(false);
  });
});
