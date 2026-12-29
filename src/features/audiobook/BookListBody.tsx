import { AudiobookSections } from './AudiobookSections';
import { FinishedSections } from './FinishedSections';
import { SeriesSections } from './SeriesSections';
import { useSeriesResolver } from './bookSeriesApi';
import type { Book } from './groupBooks';
import type { BookFilter } from './bookFilterStore';
import type { BookSort } from './sortBooks';
import { sectionTitle } from './audiobookCopy';
import { BooksSearchEmptyExtras } from '../../extensions/slots/BooksExtras';

/** The Books tab's main list, in whichever shape the view calls for: the
 * reading log by year (Finished view, newest first), series sections (By
 * series — each series its own headlined section, standalone books last), or
 * one headlined section holding the A–Z letter sections / the plain sorted
 * list. Searching always falls back to the plain list. */
export function BookListBody({
  books,
  sort,
  filter,
  hideFinished,
  query,
  focus,
  onFocused,
  shelf = false,
  otherMatches = 0,
}: {
  books: Book[];
  sort: BookSort;
  filter: BookFilter;
  hideFinished: boolean;
  query: string;
  /** A series to scroll into view in the By series view (`?series=`). */
  focus: string | null;
  /** Called once that series has been landed on, so the focus is dropped. */
  onFocused: () => void;
  /** The list is the user's bookshelf (headings say so; a fruitless search
   * reads "Nothing on your bookshelf matches"). */
  shelf?: boolean;
  /** How many books a search found elsewhere on Cadence — the "Not on Cadence?
   * Add it" prompt waits until BOTH tiers are empty. */
  otherMatches?: number;
}) {
  const seriesOf = useSeriesResolver();
  const searching = query.trim().length > 0;
  const log = filter === 'finished';
  if (log && !searching && sort === 'finished') return <FinishedSections books={books} />;
  if (!searching && sort === 'series') {
    return <SeriesSections books={books} seriesOf={seriesOf} focus={focus} onFocused={onFocused} />;
  }
  const nothing = searching && books.length === 0;
  return (
    <section data-testid={shelf ? 'bookshelf-results' : undefined}>
      <h2 className="cad-headline">{sectionTitle(searching, filter, hideFinished, shelf)}</h2>
      {/* The reading log keeps its dates under any sort or search; the
          A–Z rail is for browsing the whole library, not the log. */}
      <AudiobookSections
        books={books}
        indexed={!searching && sort === 'alpha' && !log}
        dated={log}
      />
      {nothing && (
        <p className="cad-meta" data-testid="audiobook-no-matches">
          {shelf ? 'Nothing on your bookshelf matches' : 'No audiobooks match'} “{query.trim()}”.
        </p>
      )}
      <BooksSearchEmptyExtras query={query} show={nothing && otherMatches === 0} />
    </section>
  );
}
