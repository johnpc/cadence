import { describe, expect, it } from 'vitest';
import { BOOK_SORTS, bookSortOptions, sortBooks } from './sortBooks';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const mk = (id: string, title: string, parts: Partial<JellyfinItem>[]): Book => ({
  id,
  title,
  book: { Id: id, Name: title, Type: 'AudioBook' } as JellyfinItem,
  parts: parts.map(
    (p, i) => ({ Id: `${id}-${i}`, Name: title, Type: 'AudioBook', ...p }) as JellyfinItem,
  ),
});

describe('sortBooks', () => {
  it('sorts A–Z by title, case-insensitive', () => {
    const books = [mk('b', 'banana', [{}]), mk('a', 'Apple', [{}]), mk('c', 'cherry', [{}])];
    expect(sortBooks(books, 'alpha').map((b) => b.title)).toEqual(['Apple', 'banana', 'cherry']);
  });

  it('sorts by most recently added (DateCreated desc)', () => {
    const books = [
      mk('old', 'Old', [{ DateCreated: '2024-01-01T00:00:00Z' }]),
      mk('new', 'New', [{ DateCreated: '2026-01-01T00:00:00Z' }]),
    ];
    expect(sortBooks(books, 'added').map((b) => b.id)).toEqual(['new', 'old']);
  });

  it('uses the MAX part date for a multi-file book', () => {
    const books = [
      mk('single', 'Single', [{ DateCreated: '2025-06-01T00:00:00Z' }]),
      mk('multi', 'Multi', [
        { DateCreated: '2024-01-01T00:00:00Z' },
        { DateCreated: '2026-01-01T00:00:00Z' }, // newest part wins
      ]),
    ];
    expect(sortBooks(books, 'added').map((b) => b.id)).toEqual(['multi', 'single']);
  });

  it('sorts by most recently played (UserData.LastPlayedDate desc)', () => {
    const books = [
      mk('a', 'A', [{ UserData: { LastPlayedDate: '2026-07-01T00:00:00Z' } }]),
      mk('b', 'B', [{ UserData: { LastPlayedDate: '2026-07-30T00:00:00Z' } }]),
    ];
    expect(sortBooks(books, 'played').map((b) => b.id)).toEqual(['b', 'a']);
  });

  it('keeps never-played/keyless books in server order below the dated ones (stable)', () => {
    const books = [
      mk('none1', 'None1', [{}]),
      mk('played', 'Played', [{ UserData: { LastPlayedDate: '2026-01-01T00:00:00Z' } }]),
      mk('none2', 'None2', [{}]),
    ];
    expect(sortBooks(books, 'played').map((b) => b.id)).toEqual(['played', 'none1', 'none2']);
  });

  it('does not mutate the input array', () => {
    const books = [mk('b', 'B', [{}]), mk('a', 'A', [{}])];
    const before = books.map((b) => b.id);
    sortBooks(books, 'alpha');
    expect(books.map((b) => b.id)).toEqual(before);
  });

  it("sorts by the user's rating, highest first, unrated last in their incoming order", () => {
    const books = [
      mk('u1', 'Unrated A', [{}]),
      mk('r3', 'Three', [{}]),
      mk('u2', 'Unrated B', [{}]),
      mk('r5', 'Five', [{}]),
    ];
    expect(sortBooks(books, 'rating', { r3: 3, r5: 5 }).map((b) => b.id)).toEqual([
      'r5',
      'r3',
      'u1',
      'u2',
    ]);
    expect(sortBooks(books, 'rating').map((b) => b.id)).toEqual(['u1', 'r3', 'u2', 'r5']);
  });

  it('offers the rating sort only when the server stores ratings', () => {
    expect(bookSortOptions(false).map((s) => s.value)).toEqual([
      'alpha',
      'series',
      'added',
      'played',
      'finished',
    ]);
    expect(bookSortOptions(true).map((s) => s.value)).toEqual([
      'alpha',
      'series',
      'added',
      'played',
      'finished',
      'rating',
    ]);
  });
});

describe('sortBooks: finished', () => {
  const done = (id: string, date?: string) =>
    mk(id, id, [{ UserData: { Played: true, LastPlayedDate: date } }]);

  it('puts the most recently finished book first', () => {
    const books = [
      done('older', '2025-03-01T12:00:00.000Z'),
      done('newer', '2026-11-20T12:00:00.000Z'),
    ];
    expect(sortBooks(books, 'finished').map((b) => b.id)).toEqual(['newer', 'older']);
  });

  it('keeps unfinished and undated books below, in their incoming order', () => {
    const books = [
      mk('reading', 'Reading', [{ UserData: { LastPlayedDate: '2026-12-01T12:00:00.000Z' } }]),
      done('undated'),
      done('dated', '2026-01-01T12:00:00.000Z'),
    ];
    expect(sortBooks(books, 'finished').map((b) => b.id)).toEqual(['dated', 'reading', 'undated']);
  });
});

describe('sortBooks by community score', () => {
  const books = [
    mk('low', 'Low', [{}]),
    mk('none', 'None', [{}]),
    mk('high', 'High', [{}]),
    mk('mid', 'Mid', [{}]),
  ];
  const scores: Record<string, number> = { low: 3.1, high: 4.7, mid: 4.0 };
  const scoreOf = (b: Book) => (scores[b.id] ? { rating: scores[b.id] } : null);

  it('puts the highest-rated first and unscored books last, in their incoming order', () => {
    expect(sortBooks(books, 'score', {}, scoreOf).map((b) => b.id)).toEqual([
      'high',
      'mid',
      'low',
      'none',
    ]);
  });

  it('keeps the incoming order without a score lookup', () => {
    expect(sortBooks(books, 'score').map((b) => b.id)).toEqual(['low', 'none', 'high', 'mid']);
  });

  it('offers Top rated only when the server serves scores, independently of ratings', () => {
    const labels = (opts: { label: string }[]) => opts.map((o) => o.label);
    expect(labels(bookSortOptions(false))).not.toContain('Top rated');
    expect(labels(bookSortOptions(false, true))).toContain('Top rated');
    expect(labels(bookSortOptions(false, true))).not.toContain('Your rating');
    expect(labels(bookSortOptions(true, true))).toEqual(labels(BOOK_SORTS));
  });

  it("sorts 'series' A–Z like alpha (the grouping happens in the view)", () => {
    const books = [mk('b', 'banana', [{}]), mk('a', 'Apple', [{}])];
    expect(sortBooks(books, 'series').map((b) => b.title)).toEqual(['Apple', 'banana']);
  });
});
