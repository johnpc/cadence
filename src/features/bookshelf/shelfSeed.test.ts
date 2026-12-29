import { afterEach, describe, expect, it } from 'vitest';
import type { JellyfinItem } from '../../lib/jellyfinTypes';
import type { Book } from '../audiobook/groupBooks';
import { isShelfSeeded, markShelfSeeded, seedCandidates, shelfSeededStore } from './shelfSeed';

const TICK = 10_000_000;
const book = (id: string, over: Partial<JellyfinItem> = {}): Book => {
  const p = {
    Id: id,
    Name: id,
    Type: 'AudioBook',
    RunTimeTicks: 600 * TICK,
    ...over,
  } as JellyfinItem;
  return { id, book: p, title: id, parts: [p] };
};

afterEach(() => localStorage.clear());

describe('seedCandidates', () => {
  it('picks started, finished, hearted and rated books that are not yet shelved', () => {
    const books = [
      book('untouched'),
      book('started', { UserData: { PlaybackPositionTicks: 120 * TICK } }),
      book('finished', { UserData: { Played: true } }),
      book('hearted', { UserData: { IsFavorite: true } }),
      book('rated'),
      book('already', { UserData: { Played: true } }),
    ];
    expect(seedCandidates(books, { already: 't' }, { rated: 4 })).toEqual([
      'started',
      'finished',
      'hearted',
      'rated',
    ]);
  });

  it('is empty when nothing was ever touched', () => {
    expect(seedCandidates([book('a'), book('b')], {}, {})).toEqual([]);
  });
});

describe('shelfSeededStore', () => {
  it('remembers each seeded user once and survives junk in storage', () => {
    expect(isShelfSeeded('u1')).toBe(false);
    markShelfSeeded('u1');
    markShelfSeeded('u1');
    expect(shelfSeededStore.get()).toEqual(['u1']);
    markShelfSeeded('u2');
    expect(isShelfSeeded('u2')).toBe(true);
    localStorage.setItem('cadence.books.shelf-seeded', '{not json');
    expect(shelfSeededStore.get()).toEqual([]);
    localStorage.setItem('cadence.books.shelf-seeded', '[1, "ok"]');
    expect(shelfSeededStore.get()).toEqual(['ok']);
  });
});
