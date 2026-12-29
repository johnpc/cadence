/** Which books the user just added this session, so every card for that book
 * reads "Being added to Cadence" before the plugin's recent-grab memory is
 * consulted again. Only a successful grab (2xx) flips a book — a refused one
 * leaves the card exactly as it was. Lives in the shared Discover overrides
 * store, keyed by the normalised title + author. */
import { useStore } from '../../../lib/store';
import type { Availability } from '../discoverTypes';
import { discoverOverrides } from '../discoverOverrides';
import type { DiscoverBook } from './bookDiscoverTypes';
import { bookKey } from './bookKey';

/** Remember that a book is being added. */
export function markBookAdding(title: string, author: string | null): void {
  const key = bookKey(title, author);
  discoverOverrides.update((s) => ({ ...s, addingBooks: { ...s.addingBooks, [key]: true } }));
}

/** Pure: the availability to show, given the server's and this session's grabs. */
export function effectiveBookAvailability(
  book: Pick<DiscoverBook, 'Title' | 'Author' | 'Availability'>,
  addingBooks: Record<string, true>,
): Availability {
  if (book.Availability === 'OnCadence') return book.Availability;
  return addingBooks[bookKey(book.Title, book.Author)] ? 'BeingAdded' : book.Availability;
}

/** React: a book's availability with this session's grabs applied. */
export function useBookAvailability(
  book: Pick<DiscoverBook, 'Title' | 'Author' | 'Availability'>,
): Availability {
  const { addingBooks } = useStore(discoverOverrides);
  return effectiveBookAvailability(book, addingBooks);
}
