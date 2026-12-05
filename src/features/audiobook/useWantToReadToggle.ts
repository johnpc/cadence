import { clearItemRating, likeItem } from '../../lib/jellyfinRating';
import type { Book } from './groupBooks';
import { useOptimisticFlag } from './useOptimisticFlag';
import { isWanted } from './wantToRead';

/** Add a book to / remove it from the Want to read shortlist (a thumbs-up on
 * its first part, per user, synced by Jellyfin). */
export function useWantToReadToggle(book: Book) {
  const { on, toggle, busy } = useOptimisticFlag({
    key: book.id,
    serverValue: isWanted(book),
    apply: (next) => (next ? likeItem(book.book.Id) : clearItemRating(book.book.Id)),
    failCopy: (next) =>
      next ? "Couldn't add to Want to read" : "Couldn't remove from Want to read",
  });
  return { wanted: on, toggle, busy };
}
