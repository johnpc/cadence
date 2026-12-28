// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { JellyfinItem } from '../../lib/jellyfinTypes';
import type { BookPosition } from './bookPosition';
import { captureBookmark } from './captureBookmark';

const part = { Id: 'p2', Name: 'Book', Type: 'AudioBook' } as JellyfinItem;
const span = (position: number) => ({ title: 'Book', position, duration: 900, remainingAtRate: 0 });

describe('captureBookmark', () => {
  it('records the playing part, its position, the book-global position and the chapter', () => {
    const model: BookPosition = {
      book: span(342),
      chapter: { ...span(42), start: 300, index: 1, count: 3, title: 'Part 2 of 3' },
    };
    expect(captureBookmark(part, model, 42)).toEqual({
      PartId: 'p2',
      PositionSeconds: 42,
      GlobalSeconds: 342,
      Chapter: 'Part 2 of 3',
    });
  });

  it('has no chapter for a single file without markers, and never goes negative', () => {
    const model: BookPosition = { book: span(-0.5), chapter: null };
    expect(captureBookmark(part, model, -1)).toEqual({
      PartId: 'p2',
      PositionSeconds: 0,
      GlobalSeconds: 0,
      Chapter: null,
    });
  });
});
