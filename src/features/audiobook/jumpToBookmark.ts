import { setPendingSeek } from '../player/pendingSeek';
import type { JellyfinItem } from '../../lib/jellyfinTypes';
import type { BookmarkRecord } from './bookBookmarksApi';
import type { Book } from './groupBooks';
import { playBook } from './playBook';

/** The player slice needed to jump to a bookmark. */
interface BookmarkPlayer {
  current: JellyfinItem | null;
  queue: JellyfinItem[];
  seek: (seconds: number) => void;
  jumpTo: (index: number) => void;
  playQueue: (tracks: JellyfinItem[], index: number) => void;
}

/**
 * Go to a bookmark: if its part is already loaded, just seek; if the book is the
 * queue, jump to that part and seek once it loads; otherwise start the book at
 * that part with the seek pending. Resolves to false when the bookmark's part is
 * no longer in the book (the file was removed) — the caller says so.
 */
export function jumpToBookmark(
  player: BookmarkPlayer,
  book: Book,
  bookmark: Pick<BookmarkRecord, 'PartId' | 'PositionSeconds'>,
): boolean {
  const partIndex = book.parts.findIndex((p) => p.Id === bookmark.PartId);
  if (partIndex < 0) return false;
  if (player.current?.Id === bookmark.PartId) {
    player.seek(bookmark.PositionSeconds);
    return true;
  }
  setPendingSeek(bookmark.PartId, bookmark.PositionSeconds);
  const queueIndex = player.queue.findIndex((t) => t.Id === bookmark.PartId);
  if (queueIndex >= 0) player.jumpTo(queueIndex);
  else playBook(player, book, partIndex);
  return true;
}
