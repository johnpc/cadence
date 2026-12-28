import { useEffect, useMemo, useState } from 'react';
import { useHistory, useLocation } from 'react-router-dom';
import { LoadState } from '../../components/LoadState';
import { AudiobookControls } from './AudiobookControls';
import { BookRow } from './BookRow';
import { BookListBody } from './BookListBody';
import { groupBooks } from './groupBooks';
import { filterBooks } from './filterBooks';
import { highlightBooks } from './highlightBooks';
import { bookSortOptions, sortBooks, type BookSort } from './sortBooks';
import { useBookRatings, useBookRatingsEnabled } from './useBookRatings';
import { useBookScores, useBookScoresEnabled } from './useBookScores';
import { scoreOf } from './bookScores';
import { useAudiobookLibrary } from './useAudiobookLibrary';
import { bookOutline } from 'ionicons/icons';
import { useStore } from '../../lib/store';
import { useReadAlongLibrary } from '../readalong/useReadAlongLibrary';
import { BookFilterChips } from './BookFilterChips';
import { bookFilterStore } from './bookFilterStore';
import { effectiveSort } from './effectiveSort';
import { hideFinishedStore } from './hideFinishedStore';
import { applyBookFilter, effectiveBookFilter } from './readAlongFilter';
import { applyFinishedFilter } from './finishedFilter';
import { emptyCopy } from './audiobookCopy';
import { focusedSeries } from './seriesRoute';

/** The audiobook library: a search + sort tools row, filter chips, a "Continue
 * listening" top section (in-progress books, resuming where you left off — mark
 * one finished or clear its progress from its "…" menu to take it off), and the
 * full book list with multi-file books collapsed into one row (groupBooks).
 * Search filters the full list; sort orders it (A–Z / recently added / recently
 * played / recently finished / your rating / top rated — the last two only when
 * the plugin stores ratings / serves community scores); the highlights hide
 * while searching. Sorted A–Z,
 * the list is split into letter sections with an A–Z rail to jump by
 * (AudiobookSections); By series groups it into one section per series in
 * reading order with standalone books last (SeriesSections — a book page's
 * "Book 2 of …" line lands here via `?series=`). The Finished chip turns the tab into a reading log:
 * only finished books, newest first, in year sections with each row dated
 * (FinishedSections); Hide finished steps aside there. With a Storyteller
 * bridge and at least one book ready, All / Read along chips narrow both
 * sections to the books that can be read along; Hide finished drops the books
 * with every part played from both. */
export function Audiobooks() {
  const { books, highlights, isLoading, isError, refetch } = useAudiobookLibrary();
  const [query, setQuery] = useState('');
  const history = useHistory();
  const focus = focusedSeries(useLocation().search);
  // Arriving from a book's "Book 2 of …" line (`?series=`): open in the series
  // view (no A–Z flash), where SeriesSections scrolls that series into view and
  // then reports back so the URL — and the jump — are consumed once.
  const [chosenSort, setChosenSort] = useState<BookSort | null>(focus ? 'series' : null);
  useEffect(() => {
    if (focus) setChosenSort('series');
  }, [focus]);
  const readAlong = useReadAlongLibrary();
  const ratings = useBookRatings();
  const ratingsEnabled = useBookRatingsEnabled();
  const scoresEnabled = useBookScoresEnabled();
  const scores = useBookScores();
  const storedFilter = useStore(bookFilterStore);
  const storedHide = useStore(hideFinishedStore);
  const filter = effectiveBookFilter(storedFilter, readAlong);
  const log = filter === 'finished';
  const hideFinished = storedHide && !log;
  // "Top rated" means nothing once the server stops serving scores: fall back to the default.
  const chosen = chosenSort === 'score' && !scoresEnabled ? null : chosenSort;
  const sort = effectiveSort(chosen, filter);
  const grouped = useMemo(
    () => applyFinishedFilter(applyBookFilter(groupBooks(books), filter, readAlong), hideFinished),
    [books, filter, readAlong, hideFinished],
  );
  const shown = useMemo(
    () => sortBooks(filterBooks(grouped, query), sort, ratings, (b) => scoreOf(scores, b)),
    [grouped, query, sort, ratings, scores],
  );
  // Resolve the raw resumable/favorite PART items to their grouped books, so the
  // top section shows real book rows (not orphan chapter fragments like "Preface").
  const topBooks = useMemo(() => highlightBooks(highlights, grouped), [highlights, grouped]);
  const searching = query.trim().length > 0;
  const empty = emptyCopy(filter, hideFinished);

  return (
    <LoadState
      isLoading={isLoading}
      isError={isError}
      onRetry={refetch}
      isEmpty={books.length === 0}
      emptyTitle="No audiobooks"
      emptyMessage="Add audiobooks to your Jellyfin Books library and they'll appear here."
      emptyIcon={bookOutline}
    >
      <div data-testid="audiobooks">
        <AudiobookControls
          query={query}
          onQuery={setQuery}
          sort={sort}
          onSort={setChosenSort}
          sorts={bookSortOptions(ratingsEnabled, scoresEnabled)}
        />
        <BookFilterChips
          filter={filter}
          onChange={(f) => bookFilterStore.set(f)}
          readAlongAvailable={readAlong.ready > 0}
          hideFinished={hideFinished}
          onHideFinished={(on) => hideFinishedStore.set(on)}
        />
        {!searching && topBooks.length > 0 && (
          <section data-testid="audiobooks-highlights">
            <h2 className="cad-headline">Continue listening</h2>
            {topBooks.map((book) => (
              <BookRow key={book.id} book={book} resumable />
            ))}
          </section>
        )}
        <LoadState
          isLoading={false}
          isEmpty={grouped.length === 0}
          emptyTitle={empty.title}
          emptyMessage={empty.message}
          emptyIcon={bookOutline}
        >
          <BookListBody
            books={shown}
            sort={sort}
            filter={filter}
            hideFinished={hideFinished}
            query={query}
            focus={focus}
            onFocused={() => history.replace('/audiobooks')}
          />
        </LoadState>
      </div>
    </LoadState>
  );
}
