import { useMemo } from 'react';
import { useHistory } from 'react-router-dom';
import { BookRow } from './BookRow';
import { useSeriesResolver } from './bookSeriesApi';
import { bookProgress } from './bookProgress';
import { groupBooks, type Book } from './groupBooks';
import { buildSeriesIndex, nextInSeries, previousInSeries, seriesMembersOf } from './seriesIndex';
import { useAudiobookLibrary } from './useAudiobookLibrary';
import './seriesSections.css';

/** "Next in series" on a book's page: the library's next volume as a book row
 * (cover, short title + position, author, progress — tap to open, cover to
 * play), plus a small
 * "Previous in series" pointer when this book hasn't been started and an
 * earlier volume is here. Only ever points at books the library HAS; when the
 * series data gives nothing to point at, nothing is rendered. */
export function NextInSeries({ book }: { book: Book }) {
  const history = useHistory();
  const { books } = useAudiobookLibrary();
  const seriesOf = useSeriesResolver();
  const { next, previous } = useMemo(() => {
    const index = buildSeriesIndex(groupBooks(books), seriesOf);
    const members = seriesMembersOf(book, index, seriesOf);
    return { next: nextInSeries(book, members), previous: previousInSeries(book, members) };
  }, [book, books, seriesOf]);
  const showPrevious = previous !== null && !bookProgress(book).started;
  if (!next && !showPrevious) return null;
  return (
    <section data-testid="next-in-series">
      {next && (
        <>
          <h2 className="cad-headline">Next in series</h2>
          <BookRow book={next.book} position={next.position} title={next.title} />
        </>
      )}
      {showPrevious && (
        <p className="cad-meta series-prev" data-testid="previous-in-series">
          Previous in series:{' '}
          <button
            type="button"
            className="series-prev__link"
            onClick={() => history.push(`/audiobook/${encodeURIComponent(previous.book.id)}`)}
          >
            {previous.title}
          </button>
        </p>
      )}
    </section>
  );
}
