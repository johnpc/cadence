import { statusOf, type ReadAlongIndex } from '../readalong/readAlongLibrary';
import { bookProgress } from './bookProgress';
import type { Book } from './groupBooks';
import type { BookFilter } from './bookFilterStore';
import { isWanted } from './wantToRead';

/** The filter actually in force: 'readalong' only counts while its chip is
 * shown (a bridge with at least one ready book) — a stored choice from a
 * server that no longer has read-along must not hide the whole library. */
export function effectiveBookFilter(stored: BookFilter, index: ReadAlongIndex): BookFilter {
  return stored === 'readalong' && index.ready === 0 ? 'all' : stored;
}

/** Narrow the list to one view. On a bookshelf (`shelf`) every book listed is
 * already the user's, so "Want to read" means the shelved books not yet
 * started; without one it is the old shortlist (the book's favorite). */
export function applyBookFilter(
  books: Book[],
  filter: BookFilter,
  index: ReadAlongIndex,
  shelf = false,
): Book[] {
  if (filter === 'all') return books;
  if (filter === 'wanted') {
    return shelf ? books.filter((b) => !bookProgress(b).started) : books.filter(isWanted);
  }
  if (filter === 'reading') {
    return books.filter((b) => {
      const p = bookProgress(b);
      return p.started && !p.completed;
    });
  }
  if (filter === 'finished') return books.filter((b) => bookProgress(b).completed);
  return books.filter((b) => statusOf(index, b) === 'ready');
}
