import { finishedYear } from './finishedDate';
import type { Book } from './groupBooks';

export interface YearSection {
  /** "2026", or '' for finished books whose date is unknown (listed last). */
  year: string;
  books: Book[];
}

/** Split a finished list (already newest-first) into runs by year, in list
 * order — the reading log's "2026 · 12 books" sections. Undated books form one
 * trailing section. Pure. */
export function yearSections(books: Book[]): YearSection[] {
  const sections: YearSection[] = [];
  for (const book of books) {
    const year = finishedYear(book);
    const last = sections[sections.length - 1];
    if (last && last.year === year) last.books.push(book);
    else sections.push({ year, books: [book] });
  }
  return sections;
}

/** "12 books" / "1 book" — the count beside a year header. */
export function bookCount(n: number): string {
  return n === 1 ? '1 book' : `${n} books`;
}
