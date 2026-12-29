// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { applyBookFilter, effectiveBookFilter } from './readAlongFilter';
import { EMPTY_INDEX, indexLibrary } from '../readalong/readAlongLibrary';
import type { Book } from './groupBooks';

const book = (id: string, likes?: boolean) =>
  ({
    id,
    parts: [{ Id: id }],
    title: id,
    book: { Id: id, UserData: { IsFavorite: likes } },
  }) as unknown as Book;
const index = indexLibrary({
  Status: 'ok',
  Books: [
    { ItemId: 'a', Status: 'ready' },
    { ItemId: 'b', Status: 'aligning' },
  ],
});

describe('effectiveBookFilter', () => {
  it('keeps the stored choice while some book is ready', () => {
    expect(effectiveBookFilter('readalong', index)).toBe('readalong');
  });

  it('falls back to all when nothing can be read along', () => {
    expect(effectiveBookFilter('readalong', EMPTY_INDEX)).toBe('all');
  });
});

describe('applyBookFilter', () => {
  const books = [book('a'), book('b'), book('c')];
  it('all keeps every book', () => {
    expect(applyBookFilter(books, 'all', index)).toBe(books);
  });

  it('wanted keeps only the shortlisted ones', () => {
    expect(applyBookFilter([book('a'), book('b', true)], 'wanted', index).map((b) => b.id)).toEqual(
      ['b'],
    );
  });

  it('wanted survives a server without read-along', () => {
    expect(effectiveBookFilter('wanted', EMPTY_INDEX)).toBe('wanted');
  });

  it('on a bookshelf, wanted means shelved but not started', () => {
    const started = {
      id: 's',
      title: 's',
      parts: [
        { Id: 's', RunTimeTicks: 6_000_000_000, UserData: { PlaybackPositionTicks: 900_000_000 } },
      ],
      book: { Id: 's' },
    } as unknown as Book;
    expect(applyBookFilter([book('a'), started], 'wanted', index, true).map((b) => b.id)).toEqual([
      'a',
    ]);
    expect(applyBookFilter([book('a'), started], 'reading', index).map((b) => b.id)).toEqual(['s']);
  });

  it('readalong keeps only the ready ones', () => {
    expect(applyBookFilter(books, 'readalong', index).map((b) => b.id)).toEqual(['a']);
  });
});

describe('applyBookFilter: finished', () => {
  const done = {
    id: 'done',
    title: 'done',
    parts: [
      { Id: 'd1', UserData: { Played: true } },
      { Id: 'd2', UserData: { Played: true } },
    ],
    book: { Id: 'd1' },
  } as unknown as Book;
  const half = {
    id: 'half',
    title: 'half',
    parts: [
      { Id: 'h1', RunTimeTicks: 600_000_000, UserData: { Played: true } },
      { Id: 'h2', RunTimeTicks: 600_000_000 },
    ],
    book: { Id: 'h1' },
  } as unknown as Book;

  it('reading drops the finished ones', () => {
    expect(applyBookFilter([half, done], 'reading', EMPTY_INDEX).map((b) => b.id)).toEqual([
      'half',
    ]);
  });

  it('keeps only the books with every part played', () => {
    expect(
      applyBookFilter([half, done, book('x')], 'finished', EMPTY_INDEX).map((b) => b.id),
    ).toEqual(['done']);
  });

  it('survives a server without read-along', () => {
    expect(effectiveBookFilter('finished', EMPTY_INDEX)).toBe('finished');
  });
});
