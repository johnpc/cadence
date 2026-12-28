import { describe, expect, it } from 'vitest';
import { EMPTY_SCORES, indexScores, scoreOf } from './bookScores';

const res = {
  UpdatedAt: '2026-12-28T00:00:00Z',
  Scores: [
    {
      ItemId: 'p1',
      Rating: 4.51,
      Count: 10387,
      Source: 'hardcover' as const,
      Url: 'https://hardcover.app/books/phm',
    },
    {
      ItemId: 'p2',
      Rating: 4.51,
      Count: 10387,
      Source: 'hardcover' as const,
      Url: 'https://hardcover.app/books/phm',
    },
    {
      ItemId: 'ol',
      Rating: 3.9,
      Count: 87,
      Source: 'openlibrary' as const,
      Url: 'https://openlibrary.org/works/OL1W',
    },
    { ItemId: 'zero', Rating: 0, Count: 0, Source: 'openlibrary' as const, Url: 'u' },
    { ItemId: 'odd', Rating: 4, Count: 3, Source: 'elsewhere' as unknown as 'hardcover', Url: 'u' },
  ],
};

describe('indexScores', () => {
  it('keys every entry by item id and drops rating-less ones', () => {
    const index = indexScores(res);
    expect(index.get('p1')).toEqual({
      rating: 4.51,
      count: 10387,
      source: 'hardcover',
      url: 'https://hardcover.app/books/phm',
    });
    expect(index.get('ol')?.source).toBe('openlibrary');
    expect(index.has('zero')).toBe(false);
  });

  it('treats an unknown source as Open Library rather than inventing a label', () => {
    expect(indexScores(res).get('odd')?.source).toBe('openlibrary');
  });

  it('tolerates a response without Scores', () => {
    expect(indexScores({ UpdatedAt: null, Scores: undefined as unknown as [] }).size).toBe(0);
  });
});

describe('scoreOf', () => {
  const index = indexScores(res);
  it('looks the book up by its representative part, else any part', () => {
    expect(scoreOf(index, { book: { Id: 'p1' }, parts: [{ Id: 'p1' }, { Id: 'p2' }] })?.count).toBe(
      10387,
    );
    expect(
      scoreOf(index, { book: { Id: 'other' }, parts: [{ Id: 'other' }, { Id: 'p2' }] })?.count,
    ).toBe(10387);
  });
  it('is null for an unscored book and on the empty index', () => {
    expect(scoreOf(index, { book: { Id: 'x' }, parts: [{ Id: 'x' }] })).toBeNull();
    expect(scoreOf(EMPTY_SCORES, { book: { Id: 'p1' }, parts: [] })).toBeNull();
  });
});
