import { bookProgress } from './bookProgress';
import type { Book } from './groupBooks';

/** Drop finished books (every part played) when the Hide finished chip is on. */
export function applyFinishedFilter(books: Book[], hideFinished: boolean): Book[] {
  if (!hideFinished) return books;
  return books.filter((b) => !bookProgress(b).completed);
}
