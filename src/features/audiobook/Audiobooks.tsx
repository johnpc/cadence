import { useMemo, useState } from 'react';
import { LoadState } from '../../components/LoadState';
import { AudiobookControls } from './AudiobookControls';
import { AudiobookSections } from './AudiobookSections';
import { BookRow } from './BookRow';
import { groupBooks } from './groupBooks';
import { filterBooks } from './filterBooks';
import { highlightBooks } from './highlightBooks';
import { sortBooks, type BookSort } from './sortBooks';
import { useAudiobookLibrary } from './useAudiobookLibrary';
import { bookOutline } from 'ionicons/icons';
import { useStore } from '../../lib/store';
import { useReadAlongLibrary } from '../readalong/useReadAlongLibrary';
import { BookFilterChips } from './BookFilterChips';
import { bookFilterStore } from './bookFilterStore';
import { hideFinishedStore } from './hideFinishedStore';
import { applyBookFilter, effectiveBookFilter } from './readAlongFilter';
import { applyFinishedFilter } from './finishedFilter';
import { emptyCopy, sectionTitle } from './audiobookCopy';

/** The audiobook library: a search + sort tools row, filter chips, a "Continue
 * listening & favorites" top section (in-progress + favorited books, resuming
 * where you left off — each with a mark-finished control to clear it), and the
 * full book list with multi-file books collapsed into one row (groupBooks).
 * Search filters the full list; sort orders it (A–Z / recently added / recently
 * played); the highlights hide while searching. Sorted A–Z, the list is split
 * into letter sections with an A–Z rail to jump by (AudiobookSections). With a
 * Storyteller bridge and at least one book ready, All / Read along chips narrow
 * both sections to the books that can be read along; Hide finished drops the
 * books with every part played from both. */
export function Audiobooks() {
  const { books, highlights, isLoading, isError, refetch } = useAudiobookLibrary();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<BookSort>('alpha');
  const readAlong = useReadAlongLibrary();
  const storedFilter = useStore(bookFilterStore);
  const hideFinished = useStore(hideFinishedStore);
  const filter = effectiveBookFilter(storedFilter, readAlong);
  const grouped = useMemo(
    () => applyFinishedFilter(applyBookFilter(groupBooks(books), filter, readAlong), hideFinished),
    [books, filter, readAlong, hideFinished],
  );
  const shown = useMemo(() => sortBooks(filterBooks(grouped, query), sort), [grouped, query, sort]);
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
        <AudiobookControls query={query} onQuery={setQuery} sort={sort} onSort={setSort} />
        <BookFilterChips
          filter={filter}
          onChange={(f) => bookFilterStore.set(f)}
          readAlongAvailable={readAlong.ready > 0}
          hideFinished={hideFinished}
          onHideFinished={(on) => hideFinishedStore.set(on)}
        />
        {!searching && topBooks.length > 0 && (
          <section data-testid="audiobooks-highlights">
            <h2 className="cad-headline">Continue listening &amp; favorites</h2>
            {topBooks.map((book) => (
              <BookRow key={book.id} book={book} finishable />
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
          <section>
            <h2 className="cad-headline">{sectionTitle(searching, filter, hideFinished)}</h2>
            <AudiobookSections books={shown} indexed={!searching && sort === 'alpha'} />
            {searching && shown.length === 0 && (
              <p className="cad-meta" data-testid="audiobook-no-matches">
                No audiobooks match “{query.trim()}”.
              </p>
            )}
          </section>
        </LoadState>
      </div>
    </LoadState>
  );
}
