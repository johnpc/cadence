import { bookProgress } from '../audiobook/bookProgress';
import type { Book } from '../audiobook/groupBooks';
import type { BookRatings } from '../audiobook/bookRatingsApi';
import { createStoredValue } from '../../lib/store';
import type { Shelf } from './bookShelfApi';

/**
 * The books a brand-new bookshelf should start with: everything the user had
 * already started, finished, hearted (the old Want to read bookmark) or rated
 * before the shelf existed — minus what is already on it. Pure.
 */
export function seedCandidates(books: Book[], shelf: Shelf, ratings: BookRatings): string[] {
  return books
    .filter((b) => !(b.id in shelf))
    .filter((b) => {
      const p = bookProgress(b);
      return p.started || b.book.UserData?.IsFavorite === true || (ratings[b.id] ?? 0) > 0;
    })
    .map((b) => b.id);
}

/** Which users this device has already seeded a bookshelf for — seeding is a
 * one-time import of past listening, so a book later removed on purpose must
 * not come back on the next visit. */
export const shelfSeededStore = createStoredValue<readonly string[]>({
  key: 'cadence.books.shelf-seeded',
  parse: (raw) => {
    try {
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
    } catch {
      return [];
    }
  },
  serialize: (users) => JSON.stringify(users),
});

export function isShelfSeeded(userId: string): boolean {
  return shelfSeededStore.get().includes(userId);
}

export function markShelfSeeded(userId: string): void {
  if (!isShelfSeeded(userId)) shelfSeededStore.set([...shelfSeededStore.get(), userId]);
}
