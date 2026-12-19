import { bookOutline } from 'ionicons/icons';
import { BarPage } from '../../components/barPage/BarPage';
import { LoadState } from '../../components/LoadState';
import { BookRow } from '../audiobook/BookRow';
import { useOfflineLibrary } from './useOfflineLibrary';

/** The Books tab while Offline mode is on: only the audiobooks downloaded to
 * this device, each playable with no connection. */
export function OfflineBooksPage() {
  const { audiobooks } = useOfflineLibrary();
  return (
    <BarPage kind="tab-root" title="Books">
      <LoadState
        isLoading={false}
        isEmpty={audiobooks.length === 0}
        emptyTitle="No downloaded books"
        emptyMessage="Books you download show up here and play with no connection. Go online to download one."
        emptyIcon={bookOutline}
      >
        <div data-testid="offline-books">
          <p className="cad-meta" data-testid="offline-books-note">
            Showing only the books downloaded to this device.
          </p>
          {audiobooks.map((book) => (
            <BookRow key={book.id} book={book} />
          ))}
        </div>
      </LoadState>
    </BarPage>
  );
}
