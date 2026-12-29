import { hoursMinutes } from './bookProgressLabel';
import type { Book } from './groupBooks';

/** How long an audiobook runs, in the compact "10h 30m" the rest of the Books
 * tab speaks — shared by the library rows, the book header, and Discover's
 * book cards (where the length comes from the catalogue, not from parts). */

/** The book's total run time in seconds, summed over its parts (0 when no part
 * reports one). */
export function bookTotalSeconds(book: Pick<Book, 'parts'>): number {
  const ticks = book.parts.reduce((sum, p) => sum + (p.RunTimeTicks ?? 0), 0);
  return ticks / 10_000_000;
}

/** "10h 30m" / "45m" for a length in seconds; null when unknown or zero, so a
 * meta line can simply leave it out. */
export function audioLengthLabel(seconds: number | null | undefined): string | null {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds) || seconds <= 0) {
    return null;
  }
  return hoursMinutes(seconds);
}
