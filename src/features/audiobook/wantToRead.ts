import type { Book } from './groupBooks';

/** A book is on the Want to read shortlist when its representative item (the
 * first part) is a Jellyfin favorite. One flag, one control: the bookmark IS the
 * book's heart, so books hearted before this existed are already shortlisted,
 * and it syncs through Jellyfin like any favorite. */
export function isWanted(book: Book): boolean {
  return book.book.UserData?.IsFavorite === true;
}
