import { useMemo } from 'react';
import { BookRow } from './BookRow';
import { groupBooks, type Book } from './groupBooks';
import { bookAuthor, moreByAuthor } from './authorBooks';
import { useAudiobookLibrary } from './useAudiobookLibrary';

/** "More by <author>" on a book's page: the author's other books as rows (so a
 * series' other volumes are one tap away). Reads the same cached library as
 * the list — no extra fetch — and renders nothing for a lone title. */
export function MoreByAuthor({ book }: { book: Book }) {
  const { books } = useAudiobookLibrary();
  const others = useMemo(() => moreByAuthor(book, groupBooks(books)), [book, books]);
  if (others.length === 0) return null;
  return (
    <section data-testid="more-by-author">
      <h2 className="cad-headline">More by {bookAuthor(book)}</h2>
      {others.map((b) => (
        <BookRow key={b.id} book={b} />
      ))}
    </section>
  );
}
