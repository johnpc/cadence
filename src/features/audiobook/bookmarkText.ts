import { formatTime } from '../player/playerFormat';
import type { BookmarkRecord } from './bookBookmarksApi';

/** A bookmark's moment as a clock: "0:42", "1:23:45" — the book-global position,
 * so two bookmarks in different parts still read in listening order. */
export function bookmarkTime(b: Pick<BookmarkRecord, 'GlobalSeconds'>): string {
  return formatTime(b.GlobalSeconds);
}

/** Bookmarks in listening order (earliest moment first); ties keep creation order. */
export function sortBookmarks(bookmarks: readonly BookmarkRecord[]): BookmarkRecord[] {
  return [...bookmarks].sort(
    (a, b) => a.GlobalSeconds - b.GlobalSeconds || a.CreatedAt.localeCompare(b.CreatedAt),
  );
}

/** What the toast says right after a tap: "Bookmarked at 1:23:45 · Chapter 4". */
export function bookmarkedMessage(b: Pick<BookmarkRecord, 'GlobalSeconds' | 'Chapter'>): string {
  const where = bookmarkTime(b);
  return b.Chapter ? `Bookmarked at ${where} · ${b.Chapter}` : `Bookmarked at ${where}`;
}

/** One list line: "1:23:45 · Chapter 4 — the note" (chapter and note each
 * omitted when absent). */
export function bookmarkLine(b: BookmarkRecord): string {
  const head = [bookmarkTime(b), b.Chapter].filter(Boolean).join(' · ');
  return b.Note ? `${head} — ${b.Note}` : head;
}

/** The whole list as plain text for the clipboard: a "Title — Author" header,
 * then one line per bookmark in listening order. */
export function bookmarksAsText(
  book: { title: string; author: string },
  bookmarks: readonly BookmarkRecord[],
): string {
  const header = book.author ? `${book.title} — ${book.author}` : book.title;
  return [header, ...sortBookmarks(bookmarks).map(bookmarkLine)].join('\n');
}

/** "3 bookmarks" / "1 bookmark" for the header meta line; '' for none. */
export function bookmarkCount(n: number): string {
  if (n <= 0) return '';
  return n === 1 ? '1 bookmark' : `${n} bookmarks`;
}
