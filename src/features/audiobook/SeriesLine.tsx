import { useHistory } from 'react-router-dom';
import { useBookSeries } from './bookSeriesApi';
import type { Book } from './groupBooks';
import { seriesPath } from './seriesRoute';
import './seriesSections.css';

/** "Book 2 of The Expanse" under a book's author on its page — a quiet link
 * that lands on the Books tab's By series view at that series. Nothing is
 * rendered for a book in no series. */
export function SeriesLine({ book }: { book: Book }) {
  const history = useHistory();
  const series = useBookSeries(book);
  if (!series) return null;
  const label =
    series.position === null
      ? `Part of ${series.name}`
      : `Book ${series.position} of ${series.name}`;
  return (
    <button
      type="button"
      className="book-detail__series"
      data-testid="book-series-line"
      onClick={() => history.push(seriesPath(series.name))}
      aria-label={`${label} — see the whole series`}
    >
      {label}
    </button>
  );
}
