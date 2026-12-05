import type { Book } from './groupBooks';

/** A book is on the Want to read shortlist when its representative item (the
 * first part — the same item the heart targets) carries the user's thumbs-up. */
export function isWanted(book: Book): boolean {
  return book.book.UserData?.Likes === true;
}
