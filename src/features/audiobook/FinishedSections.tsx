import { BookRow } from './BookRow';
import type { Book } from './groupBooks';
import { bookCount, yearSections } from './yearSections';
import './finishedSections.css';

/** The reading log: finished books, newest first, split into year sections —
 * "2026 · 12 books" — each row dated with when it was finished. Undated books
 * (finished before the server kept a date) close the list under their own
 * header. */
export function FinishedSections({ books }: { books: Book[] }) {
  return (
    <div data-testid="finished-sections">
      {yearSections(books).map((s) => (
        <section key={s.year || 'undated'} data-testid="finished-year" data-year={s.year}>
          <div className="finished-year__header">
            <h2 className="cad-headline" data-testid="finished-year-title">
              {s.year || 'Date unknown'}
            </h2>
            <span className="cad-meta" data-testid="finished-year-count">
              {bookCount(s.books.length)}
            </span>
          </div>
          {s.books.map((book) => (
            <BookRow key={book.id} book={book} dated />
          ))}
        </section>
      ))}
    </div>
  );
}
