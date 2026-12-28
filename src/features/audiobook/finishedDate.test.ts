// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  finishedDate,
  finishedInputValue,
  finishedInstant,
  finishedLabel,
  finishedTime,
  finishedYear,
  localToday,
} from './finishedDate';
import type { Book } from './groupBooks';
import type { JellyfinItem } from '../../lib/jellyfinTypes';

const part = (id: string, played: boolean, date?: string): JellyfinItem =>
  ({
    Id: id,
    Name: id,
    Type: 'AudioBook',
    UserData: { Played: played, LastPlayedDate: date },
  }) as JellyfinItem;
const book = (parts: JellyfinItem[]): Book => ({
  id: parts[0].Id,
  title: 'B',
  book: parts[0],
  parts,
});
/** An instant that is a given LOCAL wall-clock time (what a listener's evening finish is). */
const local = (y: number, m: number, d: number, h = 19, min = 0) =>
  new Date(y, m - 1, d, h, min).toISOString();

describe('finishedDate', () => {
  it('is the latest part date of a finished book', () => {
    const b = book([
      part('a', true, '2026-11-20T12:00:00.000Z'),
      part('b', true, '2026-11-22T12:00:00.000Z'),
      part('c', true, '2026-11-21T12:00:00.000Z'),
    ]);
    expect(finishedDate(b)).toBe('2026-11-22T12:00:00.000Z');
    expect(finishedTime(b)).toBe(Date.parse('2026-11-22T12:00:00.000Z'));
  });

  it('is unknown for an unfinished book, even with played parts', () => {
    const b = book([part('a', true, '2026-11-20T12:00:00.000Z'), part('b', false)]);
    expect(finishedDate(b)).toBeUndefined();
    expect(finishedTime(b)).toBe(0);
  });

  it('is unknown when the server kept no date', () => {
    expect(finishedDate(book([part('a', true)]))).toBeUndefined();
    expect(finishedDate(book([part('a', true, 'garbage')]))).toBeUndefined();
  });
});

describe('finishedLabel', () => {
  it('names the LOCAL day — a 7 PM finish is that evening, not UTC tomorrow', () => {
    expect(finishedLabel(book([part('a', true, local(2026, 11, 20, 19))]))).toBe(
      'Finished Nov 20, 2026',
    );
    expect(finishedLabel(book([part('a', true, local(2026, 12, 31, 23))]))).toBe(
      'Finished Dec 31, 2026',
    );
  });

  it('is the bare word without a date', () => {
    expect(finishedLabel(book([part('a', true)]))).toBe('Finished');
  });
});

describe('finishedYear', () => {
  it('files a New Year’s Eve finish under the year it happened in, locally', () => {
    expect(finishedYear(book([part('a', true, local(2025, 12, 31, 23, 59))]))).toBe('2025');
    expect(finishedYear(book([part('a', true)]))).toBe('');
  });
});

describe('finishedInputValue', () => {
  it('is the local yyyy-mm-dd a date field takes, or empty', () => {
    expect(finishedInputValue(book([part('a', true, local(2026, 11, 20, 23))]))).toBe('2026-11-20');
    expect(finishedInputValue(book([part('a', true, local(2026, 1, 5, 1))]))).toBe('2026-01-05');
    expect(finishedInputValue(book([part('a', true)]))).toBe('');
  });
});

describe('finishedInstant', () => {
  it('pins a picked day to LOCAL noon so it reads back as that day here', () => {
    expect(finishedInstant('2026-12-01', '2026-12-28')).toBe(
      new Date(2026, 11, 1, 12).toISOString(),
    );
    expect(finishedInstant('2026-12-28', '2026-12-28')).toBe(
      new Date(2026, 11, 28, 12).toISOString(), // today is fine
    );
  });

  it('refuses a day in the future', () => {
    expect(finishedInstant('2026-12-29', '2026-12-28')).toBeNull();
    expect(finishedInstant('2099-12-31', '2026-12-28')).toBeNull();
    expect(finishedInstant(localToday())).not.toBeNull(); // default today = now
  });

  it('rejects anything that is not a complete day', () => {
    expect(finishedInstant('', '2026-12-28')).toBeNull();
    expect(finishedInstant('2026-12', '2026-12-28')).toBeNull();
    expect(finishedInstant('2026-13-45', '2026-12-28')).toBeNull();
  });
});

describe('localToday', () => {
  it('is the local calendar day, zero-padded', () => {
    expect(localToday(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(localToday(new Date(2026, 11, 28, 0, 1))).toBe('2026-12-28');
  });
});
