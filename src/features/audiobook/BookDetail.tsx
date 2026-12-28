import { IonBackButton } from '@ionic/react';
import { BarPage } from '../../components/barPage/BarPage';
import { useParams } from 'react-router-dom';
import { LoadState } from '../../components/LoadState';
import { GenreChips } from '../../components/GenreChips';
import { BookHeader } from './BookHeader';
import { BookRatingBlock } from './BookRatingBlock';
import { BookBookmarks } from './BookBookmarks';
import { BookFacts } from './BookFacts';
import { BookAbout } from './BookAbout';
import { BookParts } from './BookParts';
import { BookChapters } from './BookChapters';
import { MoreByAuthor } from './MoreByAuthor';
import { NextInSeries } from './NextInSeries';
import { useBook } from './useBook';
import './bookDetail.css';

/** One audiobook: cover + title + author + whole-book progress + Resume/Play and
 * download (BookHeader), the user's star rating (BookRatingBlock, plugin only), genres, the book's description, a facts block (length,
 * parts, year, date added), the user's bookmarks (BookBookmarks, plugin only), and finally the chapter/part list — BookParts for a
 * multi-file book, BookChapters (embedded m4b markers) for a single-file one —
 * then the next volume of its series (NextInSeries) and the author's other
 * books (MoreByAuthor).
 * Shares the library's fast plugin path via useBook, so opening a book off the
 * list is a cache hit — no extra fetch. */
export function BookDetail() {
  const { id } = useParams<{ id: string }>();
  const { book, isLoading, isError, refetch } = useBook(decodeURIComponent(id));

  return (
    <BarPage
      kind="detail"
      title={book?.title ?? 'Audiobook'}
      start={<IonBackButton defaultHref="/audiobooks" />}
    >
      <LoadState
        isLoading={isLoading}
        isError={isError}
        onRetry={refetch}
        isEmpty={!book}
        emptyTitle="Book not found"
        emptyMessage="This audiobook isn't in your library anymore."
      >
        {book && (
          <div data-testid="book-detail">
            <BookHeader book={book} />
            <BookRatingBlock book={book} />
            <GenreChips genres={book.book.Genres} />
            <BookAbout overview={book.book.Overview} />
            <BookFacts book={book} />
            <BookBookmarks book={book} />
            <BookParts book={book} />
            <BookChapters book={book} />
            <NextInSeries book={book} />
            <MoreByAuthor book={book} />
          </div>
        )}
      </LoadState>
    </BarPage>
  );
}
