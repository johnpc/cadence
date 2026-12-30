import { queryClient } from '../../lib/queryClient';
import { bookShelfEnabled } from '../../lib/runtimeConfig';
import { addToShelf, EMPTY_SHELF, type ShelfData } from './bookShelfApi';
import { BOOK_SHELF_KEY, withShelved } from './useBookShelf';

/**
 * Starting a book puts it on your bookshelf — a book you are listening to is
 * yours by definition. Plain module function (no React) so playBook can call it
 * from a row, a page or the player alike. Flips the shared cache at once, then
 * tells the server; a refused write just leaves the cache to the next refetch.
 * Nothing happens without the plugin, or when the book is already shelved.
 */
export function ensureShelved(bookId: string): void {
  if (!bookShelfEnabled()) return;
  const data = queryClient.getQueryData<ShelfData>(BOOK_SHELF_KEY) ?? EMPTY_SHELF;
  if (bookId in data.shelf) return;
  queryClient.setQueryData<ShelfData>(
    BOOK_SHELF_KEY,
    withShelved(data, bookId, true, new Date().toISOString()),
  );
  void addToShelf(bookId)
    .catch(() => undefined)
    .then(() => queryClient.invalidateQueries({ queryKey: BOOK_SHELF_KEY }));
}
