import { IonIcon, IonModal } from '@ionic/react';
import { closeOutline } from 'ionicons/icons';
import { LoadState } from '../../../components/LoadState';
import { TrackListSkeleton } from '../../../components/Skeleton';
import { bookGrabBanner, EDITIONS_COPY, editionLabel } from './bookCopy';
import { useBookGrabStatus, useEditions } from './bookDiscoverQueries';
import type { BookEdition, DiscoverBook } from './bookDiscoverTypes';
import { isPhoneViewport, sheetModalProps } from '../../../lib/sheetLayout';
import type { GrabPhase } from './useAddBook';
import './discoverBooks.css';

/** "Add <Title> to Cadence": the audiobook editions BookGrab can fetch for the
 * book, best match first; tap one and it downloads into the Books library. A
 * bottom sheet on the phone, a centred dialog on desktop. BookGrab's own
 * problem (an expired MyAnonamouse session, say) is shown verbatim in red with
 * Try again; a refused grab marks its row Failed and keeps the sheet open. */
export function EditionsSheet({
  book,
  grab,
  onPick,
  onClose,
}: {
  book: DiscoverBook | null;
  grab: GrabPhase;
  onPick: (edition: BookEdition) => void;
  onClose: () => void;
}) {
  const open = book !== null;
  const editions = useEditions(book?.Title ?? '', book?.Author ?? null, open);
  const status = useBookGrabStatus();
  const banner = bookGrabBanner(status.data);
  const rows = editions.data?.Editions ?? [];
  const problem = editions.data?.Error ?? null;
  return (
    <IonModal
      isOpen={open}
      onDidDismiss={onClose}
      className="editions-modal"
      {...sheetModalProps(isPhoneViewport())}
    >
      <div className="editions" data-testid="editions-sheet">
        <div className="editions__head">
          <div className="editions__titles">
            <h2 className="cad-headline" data-testid="editions-title">
              {EDITIONS_COPY.title(book?.Title ?? '')}
            </h2>
            <p className="cad-meta">{EDITIONS_COPY.subtitle}</p>
          </div>
          <button type="button" className="editions__close" onClick={onClose} aria-label="Close">
            <IonIcon icon={closeOutline} />
          </button>
        </div>
        {banner && (
          <p className="editions__problem cad-meta" role="alert" data-testid="editions-banner">
            {banner}
          </p>
        )}
        {problem ? (
          <div className="editions__problem-box" role="alert" data-testid="editions-error">
            <p className="editions__problem cad-meta">{problem}</p>
            <button
              type="button"
              className="discover-button discover-button--compact"
              onClick={() => void editions.refetch()}
            >
              {EDITIONS_COPY.tryAgain}
            </button>
          </div>
        ) : (
          <LoadState
            isLoading={editions.isLoading}
            isError={editions.isError}
            onRetry={() => void editions.refetch()}
            isEmpty={rows.length === 0}
            emptyTitle={EDITIONS_COPY.empty}
            emptyMessage="Try again later, or search Open Library for another spelling."
            skeleton={<TrackListSkeleton count={3} />}
          >
            <ul className="editions__list" data-testid="editions-list">
              {rows.map((e, i) => (
                <EditionRow key={e.Id} edition={e} best={i === 0} grab={grab} onPick={onPick} />
              ))}
            </ul>
          </LoadState>
        )}
      </div>
    </IonModal>
  );
}

/** One edition: a 44px+ tappable row — format, narrator, length, size, seeders —
 * the first badged "Best match". While its grab runs it says so; if BookGrab
 * refused it, the row reads Failed with the reason and a Try again. */
function EditionRow({
  edition,
  best,
  grab,
  onPick,
}: {
  edition: BookEdition;
  best: boolean;
  grab: GrabPhase;
  onPick: (edition: BookEdition) => void;
}) {
  const mine = grab.kind !== 'idle' && grab.editionId === edition.Id;
  const busy = grab.kind === 'busy';
  const failed = mine && grab.kind === 'failed' ? grab.message : null;
  return (
    <li className="editions__item" data-testid="edition-row" data-failed={failed !== null}>
      <button
        type="button"
        className="editions__row"
        disabled={busy}
        onClick={() => onPick(edition)}
        data-testid="edition-pick"
      >
        <span className="editions__label">
          <span className="editions__line" data-testid="edition-label">
            {editionLabel(edition)}
          </span>
          <span className="editions__release cad-meta">{edition.Title}</span>
        </span>
        {best && !failed && (
          <span className="editions__badge" data-testid="edition-best">
            {EDITIONS_COPY.bestMatch}
          </span>
        )}
        {mine && busy && <span className="editions__badge editions__badge--quiet">Adding…</span>}
        {failed && (
          <span className="editions__badge editions__badge--failed" data-testid="edition-failed">
            {EDITIONS_COPY.failed}
          </span>
        )}
      </button>
      {failed && (
        <div className="editions__problem-box" role="alert" data-testid="edition-error">
          <p className="editions__problem cad-meta">{failed}</p>
          <button
            type="button"
            className="discover-button discover-button--compact"
            onClick={() => onPick(edition)}
            data-testid="edition-retry"
          >
            {EDITIONS_COPY.tryAgain}
          </button>
        </div>
      )}
    </li>
  );
}
