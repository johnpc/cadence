// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { bookCount, yearSections } from './yearSections';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const done = (id: string, date?: string): Book => {
  const p = {
    Id: id,
    Name: id,
    Type: 'AudioBook',
    UserData: { Played: true, LastPlayedDate: date },
  } as JellyfinItem;
  return { id, title: id, book: p, parts: [p] };
};

describe('yearSections', () => {
  it('runs a newest-first list into year sections, undated last', () => {
    const sections = yearSections([
      done('a', '2026-11-20T12:00:00.000Z'),
      done('b', '2026-02-01T12:00:00.000Z'),
      done('c', '2025-03-01T12:00:00.000Z'),
      done('d'),
    ]);
    expect(sections.map((s) => [s.year, s.books.map((b) => b.id)])).toEqual([
      ['2026', ['a', 'b']],
      ['2025', ['c']],
      ['', ['d']],
    ]);
  });

  it('is empty for an empty list', () => {
    expect(yearSections([])).toEqual([]);
  });
});

describe('bookCount', () => {
  it('pluralises', () => {
    expect(bookCount(1)).toBe('1 book');
    expect(bookCount(12)).toBe('12 books');
  });
});
