import { bookProgress } from '../audiobook/bookProgress';
import type { Book } from '../audiobook/groupBooks';
import type { Shelf } from './bookShelfApi';

/** Where a shelved book stands: shelved but never started, under way, or done.
 * The three chips of a bookshelf (Want to read / Reading / Finished) are these. */
export type ShelfState = 'want' | 'reading' | 'finished';

/** Is this book on the user's bookshelf? */
export function onShelf(book: Pick<Book, 'id'>, shelf: Shelf): boolean {
  return book.id in shelf;
}

/** The book's shelf state, from its listening progress alone (pure). */
export function shelfStateOf(book: Book): ShelfState {
  const progress = bookProgress(book);
  if (progress.completed) return 'finished';
  return progress.started ? 'reading' : 'want';
}

/** Split the library into your bookshelf and the rest of Cadence, keeping order. */
export function splitByShelf(books: Book[], shelf: Shelf): { shelved: Book[]; rest: Book[] } {
  const shelved: Book[] = [];
  const rest: Book[] = [];
  for (const b of books) (onShelf(b, shelf) ? shelved : rest).push(b);
  return { shelved, rest };
}
