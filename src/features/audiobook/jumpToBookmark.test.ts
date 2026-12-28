// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { JellyfinItem } from '../../lib/jellyfinTypes';
import { takePendingSeek } from '../player/pendingSeek';
import type { Book } from './groupBooks';
import { jumpToBookmark } from './jumpToBookmark';

const p = (id: string) => ({ Id: id, Name: 'Book', Type: 'AudioBook' }) as JellyfinItem;
const book: Book = { id: 'p1', title: 'Book', book: p('p1'), parts: [p('p1'), p('p2'), p('p3')] };
const player = () => ({
  current: null as JellyfinItem | null,
  queue: [] as JellyfinItem[],
  seek: vi.fn(),
  jumpTo: vi.fn(),
  playQueue: vi.fn(),
});

beforeEach(() => void takePendingSeek('p2'));

describe('jumpToBookmark', () => {
  it('seeks in place when the bookmarked part is playing', () => {
    const pl = { ...player(), current: p('p2'), queue: book.parts };
    expect(jumpToBookmark(pl, book, { PartId: 'p2', PositionSeconds: 42 })).toBe(true);
    expect(pl.seek).toHaveBeenCalledWith(42);
    expect(pl.jumpTo).not.toHaveBeenCalled();
    expect(takePendingSeek('p2')).toBeNull();
  });

  it('jumps within the queue with the seek pending when another part is loaded', () => {
    const pl = { ...player(), current: p('p1'), queue: book.parts };
    expect(jumpToBookmark(pl, book, { PartId: 'p2', PositionSeconds: 42 })).toBe(true);
    expect(pl.jumpTo).toHaveBeenCalledWith(1);
    expect(pl.seek).not.toHaveBeenCalled();
    expect(takePendingSeek('p2')).toBe(42);
  });

  it('starts the book at the part when nothing of it is queued', () => {
    const pl = player();
    expect(jumpToBookmark(pl, book, { PartId: 'p3', PositionSeconds: 7 })).toBe(true);
    expect(pl.playQueue).toHaveBeenCalledWith(book.parts, 2);
    expect(takePendingSeek('p3')).toBe(7);
  });

  it('refuses a bookmark whose part left the book', () => {
    const pl = player();
    expect(jumpToBookmark(pl, book, { PartId: 'gone', PositionSeconds: 7 })).toBe(false);
    expect(pl.playQueue).not.toHaveBeenCalled();
  });
});
