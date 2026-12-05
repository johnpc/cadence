import type { Book } from './groupBooks';

/** The author a book is filed under (the same field the rows show). */
export function bookAuthor(book: Book): string {
  return book.book.AlbumArtist ?? book.book.Artists?.[0] ?? '';
}

/** The OTHER books by this book's author, in library (A–Z) order — a series
 * usually shares its author, so this is where the rest of one shows up. Empty
 * when the author is unknown or has nothing else. */
export function moreByAuthor(book: Book, library: Book[]): Book[] {
  const author = bookAuthor(book).trim().toLowerCase();
  if (!author) return [];
  return library.filter((b) => b.id !== book.id && bookAuthor(b).trim().toLowerCase() === author);
}
