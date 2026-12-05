import { describe, expect, it } from 'vitest';
import { bookAuthor, moreByAuthor } from './authorBooks';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const book = (id: string, over: Partial<JellyfinItem> = {}): Book => {
  const item = { Id: id, Name: id, Type: 'AudioBook', ...over } as JellyfinItem;
  return { id, title: id, book: item, parts: [item] };
};

const dune = book('Dune', { AlbumArtist: 'Frank Herbert' });
const messiah = book('Dune Messiah', { Artists: ['frank herbert'] });
const foundation = book('Foundation', { AlbumArtist: 'Isaac Asimov' });
const anon = book('Anon');

describe('bookAuthor', () => {
  it('prefers AlbumArtist, then the first artist, else empty', () => {
    expect(bookAuthor(dune)).toBe('Frank Herbert');
    expect(bookAuthor(messiah)).toBe('frank herbert');
    expect(bookAuthor(anon)).toBe('');
  });
});

describe('moreByAuthor', () => {
  const library = [dune, messiah, foundation, anon];

  it('lists the other books by the same author, case-insensitively, in library order', () => {
    expect(moreByAuthor(dune, library).map((b) => b.id)).toEqual(['Dune Messiah']);
    expect(moreByAuthor(messiah, library).map((b) => b.id)).toEqual(['Dune']);
  });

  it('is empty for a lone author or an unknown one', () => {
    expect(moreByAuthor(foundation, library)).toEqual([]);
    expect(moreByAuthor(anon, [anon, book('Anon2')])).toEqual([]);
  });
});
