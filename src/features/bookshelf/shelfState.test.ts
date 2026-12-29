import { describe, expect, it } from 'vitest';
import type { JellyfinItem } from '../../lib/jellyfinTypes';
import type { Book } from '../audiobook/groupBooks';
import { onShelf, shelfStateOf, splitByShelf } from './shelfState';

const TICK = 10_000_000;
const part = (id: string, over: Partial<JellyfinItem> = {}): JellyfinItem =>
  ({ Id: id, Name: id, Type: 'AudioBook', RunTimeTicks: 600 * TICK, ...over }) as JellyfinItem;
const book = (id: string, over: Partial<JellyfinItem> = {}): Book => {
  const p = part(id, over);
  return { id, book: p, title: id, parts: [p] };
};

describe('shelfState', () => {
  it('knows which books are shelved', () => {
    expect(onShelf(book('a'), { a: 't' })).toBe(true);
    expect(onShelf(book('b'), { a: 't' })).toBe(false);
  });

  it('reads the state off progress: want → reading → finished', () => {
    expect(shelfStateOf(book('a'))).toBe('want');
    expect(shelfStateOf(book('b', { UserData: { PlaybackPositionTicks: 90 * TICK } }))).toBe(
      'reading',
    );
    expect(shelfStateOf(book('c', { UserData: { Played: true } }))).toBe('finished');
  });

  it('splits the library into the shelf and the rest, in order', () => {
    const books = [book('a'), book('b'), book('c')];
    const { shelved, rest } = splitByShelf(books, { c: 't', a: 't' });
    expect(shelved.map((b) => b.id)).toEqual(['a', 'c']);
    expect(rest.map((b) => b.id)).toEqual(['b']);
  });
});
