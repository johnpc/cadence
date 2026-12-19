import { Link } from 'react-router-dom';
import { BookRow } from '../audiobook/BookRow';
import type { Book } from '../audiobook/groupBooks';
import '../home/home.css';

const SHOWN = 3;

/** The offline home's audiobooks section: the first few downloaded books as
 * rows (books read better as rows than tiles — author, parts, progress), with
 * "Show all" to the offline Books tab when there are more. Nothing when none. */
export function OfflineBooksShelf({ books }: { books: Book[] }) {
  if (books.length === 0) return null;
  return (
    <section className="shelf" data-testid="offline-books-shelf">
      <div className="shelf__head">
        <h2 className="shelf__title cad-headline">Audiobooks</h2>
        {books.length > SHOWN && (
          <Link className="shelf__see-all" to="/audiobooks" data-testid="shelf-see-all">
            Show all
          </Link>
        )}
      </div>
      {books.slice(0, SHOWN).map((book) => (
        <BookRow key={book.id} book={book} />
      ))}
    </section>
  );
}
