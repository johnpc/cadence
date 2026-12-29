import { useMemo, useState } from 'react';
import { IonBackButton } from '@ionic/react';
import { bookOutline } from 'ionicons/icons';
import { BarPage } from '../../components/barPage/BarPage';
import { LoadState } from '../../components/LoadState';
import { AudiobookControls } from '../audiobook/AudiobookControls';
import { AudiobookSections } from '../audiobook/AudiobookSections';
import { SHELF_COPY } from '../audiobook/audiobookCopy';
import { filterBooks } from '../audiobook/filterBooks';
import { groupBooks } from '../audiobook/groupBooks';
import { scoreOf } from '../audiobook/bookScores';
import { sortBooks, type BookSort } from '../audiobook/sortBooks';
import { catalogIntro, catalogSorts } from './catalogCopy';
import { useAudiobookLibrary } from '../audiobook/useAudiobookLibrary';
import { useBookScores, useBookScoresEnabled } from '../audiobook/useBookScores';
import { BooksSearchEmptyExtras } from '../../extensions/slots/BooksExtras';
import { useBookShelf } from './useBookShelf';
import './bookshelf.css';

/** Everything on Cadence: the whole audiobook catalog, searchable and sortable,
 * each row with a one-tap add to your bookshelf (a lit check once it is there).
 * The Books tab shows only your bookshelf; this is where the rest lives. */
export function CadenceBooksPage() {
  const { books, isLoading, isError, refetch } = useAudiobookLibrary();
  const { shelf } = useBookShelf();
  const scoresEnabled = useBookScoresEnabled();
  const scores = useBookScores();
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<BookSort>('alpha');
  const all = useMemo(() => groupBooks(books), [books]);
  const shown = useMemo(
    () => sortBooks(filterBooks(all, query), sort, {}, (b) => scoreOf(scores, b)),
    [all, query, sort, scores],
  );
  const searching = query.trim().length > 0;
  const shelvedCount = all.filter((b) => b.id in shelf).length;

  return (
    <BarPage
      kind="detail"
      title={SHELF_COPY.catalogTitle}
      start={<IonBackButton defaultHref="/audiobooks" />}
    >
      <LoadState
        isLoading={isLoading}
        isError={isError}
        onRetry={refetch}
        isEmpty={books.length === 0}
        emptyTitle="No audiobooks"
        emptyMessage="Add audiobooks to your Jellyfin Books library and they'll appear here."
        emptyIcon={bookOutline}
      >
        <div data-testid="cadence-catalog" className="cadence-catalog">
          <p className="cad-meta cadence-catalog__intro" data-testid="cadence-catalog-intro">
            {catalogIntro(all.length, shelvedCount)}
          </p>
          <AudiobookControls
            query={query}
            onQuery={setQuery}
            sort={sort}
            onSort={setSort}
            sorts={catalogSorts(scoresEnabled)}
          />
          <section>
            <h2 className="cad-headline">{searching ? 'Results' : 'Everything on Cadence'}</h2>
            <AudiobookSections books={shown} indexed={!searching && sort === 'alpha'} addable />
            {searching && shown.length === 0 && (
              <p className="cad-meta" data-testid="audiobook-no-matches">
                No audiobooks match “{query.trim()}”.
              </p>
            )}
            <BooksSearchEmptyExtras query={query} show={searching && shown.length === 0} />
          </section>
        </div>
      </LoadState>
    </BarPage>
  );
}
