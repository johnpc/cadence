// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { BookmarkRecord } from './bookBookmarksApi';
import {
  bookmarkCount,
  bookmarkLine,
  bookmarkTime,
  bookmarkedMessage,
  bookmarksAsText,
  sortBookmarks,
} from './bookmarkText';

const bm = (over: Partial<BookmarkRecord>): BookmarkRecord => ({
  Id: 'id',
  ItemId: 'book',
  PartId: 'part',
  PositionSeconds: 42,
  GlobalSeconds: 42,
  Chapter: null,
  Note: null,
  CreatedAt: '2026-12-28T12:00:00Z',
  ...over,
});

describe('bookmarkText', () => {
  it('formats the book-global moment as a clock', () => {
    expect(bookmarkTime(bm({ GlobalSeconds: 42 }))).toBe('0:42');
    expect(bookmarkTime(bm({ GlobalSeconds: 5025 }))).toBe('1:23:45');
  });

  it('sorts by moment, then creation', () => {
    const a = bm({ Id: 'a', GlobalSeconds: 300 });
    const b = bm({ Id: 'b', GlobalSeconds: 42, CreatedAt: '2026-12-28T12:05:00Z' });
    const c = bm({ Id: 'c', GlobalSeconds: 42, CreatedAt: '2026-12-28T12:01:00Z' });
    expect(sortBookmarks([a, b, c]).map((x) => x.Id)).toEqual(['c', 'b', 'a']);
  });

  it('says where the bookmark landed, with the chapter when known', () => {
    expect(bookmarkedMessage(bm({ GlobalSeconds: 5025, Chapter: 'Chapter 4' }))).toBe(
      'Bookmarked at 1:23:45 · Chapter 4',
    );
    expect(bookmarkedMessage(bm({ GlobalSeconds: 42 }))).toBe('Bookmarked at 0:42');
  });

  it('renders a line with optional chapter and note', () => {
    expect(bookmarkLine(bm({}))).toBe('0:42');
    expect(bookmarkLine(bm({ Chapter: 'Part 2 of 3' }))).toBe('0:42 · Part 2 of 3');
    expect(bookmarkLine(bm({ Chapter: 'Chapter 4', Note: 'the twist' }))).toBe(
      '0:42 · Chapter 4 — the twist',
    );
    expect(bookmarkLine(bm({ Note: 'no chapter' }))).toBe('0:42 — no chapter');
  });

  it('exports a header plus one line per bookmark, in listening order', () => {
    const text = bookmarksAsText({ title: 'Harbor Winds', author: 'Mara Quill' }, [
      bm({ GlobalSeconds: 300, Note: 'later' }),
      bm({ GlobalSeconds: 42, Chapter: 'Part 1 of 3' }),
    ]);
    expect(text).toBe('Harbor Winds — Mara Quill\n0:42 · Part 1 of 3\n5:00 — later');
    expect(bookmarksAsText({ title: 'Solo', author: '' }, [])).toBe('Solo');
  });

  it('counts bookmarks for the meta line', () => {
    expect(bookmarkCount(0)).toBe('');
    expect(bookmarkCount(1)).toBe('1 bookmark');
    expect(bookmarkCount(3)).toBe('3 bookmarks');
  });
});
