import { BookRow } from '../audiobook/BookRow';
import type { Book } from '../audiobook/groupBooks';
import { SHELF_COPY } from '../audiobook/audiobookCopy';

/** The second tier of a bookshelf search: books on Cadence that match but are
 * not on your bookshelf, each with a one-tap add. Renders nothing when none. */
export function AlsoOnCadence({ books }: { books: Book[] }) {
  if (books.length === 0) return null;
  return (
    <section data-testid="bookshelf-also-on-cadence">
      <h2 className="cad-headline">{SHELF_COPY.alsoOnCadence}</h2>
      {books.map((book) => (
        <BookRow key={book.id} book={book} addable />
      ))}
    </section>
  );
}
