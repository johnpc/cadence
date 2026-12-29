import { describe, expect, it } from 'vitest';
import {
  buildSeriesIndex,
  formatPosition,
  nextInSeries,
  previousInSeries,
  resolveSeries,
  seriesCountLabel,
  seriesMembersOf,
  type SeriesResolver,
} from './seriesIndex';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const mk = (id: string, title: string): Book => ({
  id,
  title,
  book: { Id: id, Name: title, Type: 'AudioBook' } as JellyfinItem,
  parts: [{ Id: id, Name: title, Type: 'AudioBook' } as JellyfinItem],
});

const expanse1 = mk('e1', 'Leviathan Wakes (The Expanse, Book 1)');
const expanse2 = mk('e2', 'Caliban’s War (The Expanse, Book 2)');
const expanse4 = mk('e4', 'Cibola Burn (The Expanse, Book 4)');
const dune = mk('d', 'Dune');
const beloved = mk('b', 'Beloved');

const parseOnly: SeriesResolver = (b) => resolveSeries(b, null);

describe('resolveSeries', () => {
  it('prefers the server’s series over the title', () => {
    expect(resolveSeries(dune, { SeriesName: 'Dune Chronicles', SeriesPosition: 1 })).toEqual({
      name: 'Dune Chronicles',
      position: 1,
      title: 'Dune',
    });
  });

  it('keeps the server’s name but borrows the title’s number when the server has none', () => {
    expect(resolveSeries(expanse4, { SeriesName: 'Expanse', SeriesPosition: null })).toEqual({
      name: 'Expanse',
      position: 4,
      title: 'Cibola Burn',
    });
  });

  it('falls back to the title, and to nothing', () => {
    expect(resolveSeries(expanse1, null)).toMatchObject({ name: 'The Expanse', position: 1 });
    expect(resolveSeries(dune, { SeriesName: null, SeriesPosition: null })).toBeNull();
    expect(resolveSeries(dune, { SeriesName: '  ', SeriesPosition: 3 })).toBeNull();
  });
});

describe('buildSeriesIndex', () => {
  it('groups by series (case-insensitively), orders members by position, A–Z series', () => {
    const index = buildSeriesIndex(
      [expanse4, beloved, mk('z', 'Zed (Alpha Saga, Book 2)'), expanse1, dune, expanse2],
      parseOnly,
    );
    expect(index.series.map((g) => g.name)).toEqual(['Alpha Saga', 'The Expanse']);
    expect(index.series[1].members.map((m) => m.title)).toEqual([
      'Leviathan Wakes',
      'Caliban’s War',
      'Cibola Burn',
    ]);
    expect(index.standalone.map((b) => b.title)).toEqual(['Beloved', 'Dune']);
  });

  it('puts unknown positions last, A–Z, and merges differently-cased names', () => {
    const resolver: SeriesResolver = (b) =>
      ({
        a: { name: 'Saga', position: null, title: 'Untold' },
        b: { name: 'saga', position: 2, title: 'Second' },
        c: { name: 'SAGA', position: null, title: 'Another' },
      })[b.id] ?? null;
    const index = buildSeriesIndex(
      [mk('a', 'Untold'), mk('b', 'Second'), mk('c', 'Another')],
      resolver,
    );
    expect(index.series).toHaveLength(1);
    expect(index.series[0].members.map((m) => m.title)).toEqual(['Second', 'Another', 'Untold']);
  });
});

describe('labels', () => {
  it('formats a position, including decimals', () => {
    expect(formatPosition(2)).toBe('#2');
    expect(formatPosition(2.5)).toBe('#2.5');
    expect(formatPosition(null)).toBe('');
  });

  it('counts a complete run as books and a gappy run against the highest position', () => {
    const full = buildSeriesIndex([expanse1, expanse2], parseOnly).series[0];
    expect(seriesCountLabel(full)).toBe('2 books');
    const gappy = buildSeriesIndex([expanse1, expanse4], parseOnly).series[0];
    expect(seriesCountLabel(gappy)).toBe('2 of 4 in your library');
    const one = buildSeriesIndex([expanse1], parseOnly).series[0];
    expect(seriesCountLabel(one)).toBe('1 book');
  });
});

describe('next / previous in series', () => {
  const index = buildSeriesIndex([expanse4, expanse1, expanse2, dune], parseOnly);
  const members = seriesMembersOf(expanse1, index, parseOnly);

  it('walks the library’s copies in reading order, skipping gaps', () => {
    expect(nextInSeries(expanse1, members)?.book.id).toBe('e2');
    expect(nextInSeries(expanse2, members)).toMatchObject({
      book: { id: 'e4' },
      title: 'Cibola Burn',
    }); // book 3 isn't here
    expect(nextInSeries(expanse4, members)).toBeNull();
    expect(previousInSeries(expanse4, members)?.book.id).toBe('e2');
    expect(previousInSeries(expanse1, members)).toBeNull();
  });

  it('answers nothing for a book outside any series or with no position', () => {
    expect(seriesMembersOf(dune, index, parseOnly)).toEqual([]);
    expect(nextInSeries(dune, members)).toBeNull();
    const unknown: SeriesResolver = (b) => ({ name: 'S', position: null, title: b.title });
    const idx = buildSeriesIndex([dune, beloved], unknown);
    const m = seriesMembersOf(dune, idx, unknown);
    expect(nextInSeries(dune, m)).toBeNull();
    expect(previousInSeries(beloved, m)).toBeNull();
  });
});
