import { IonIcon } from '@ionic/react';
import { bookOutline, closeOutline } from 'ionicons/icons';
import { pendingMeta, PENDING_COPY } from './pendingCopy';
import { useBookShelf, useRemovePending } from './useBookShelf';
import './bookshelf.css';

/** "Coming to your bookshelf": the books the user asked Cadence to add that
 * have not arrived yet — title, author, when they asked — each with a quiet ×
 * to withdraw the request (the download itself keeps going). Renders nothing
 * when nothing is on the way. */
export function PendingRequests() {
  const { pending } = useBookShelf();
  const { remove, busy } = useRemovePending();
  if (pending.length === 0) return null;
  return (
    <section data-testid="shelf-pending">
      <h2 className="cad-headline">{PENDING_COPY.title}</h2>
      <p className="cad-meta shelf-pending__hint">{PENDING_COPY.hint}</p>
      {pending.map((p) => (
        <div
          className="track-row book-row shelf-pending__row"
          data-testid="shelf-pending-row"
          key={`${p.Title}|${p.Author ?? ''}`}
        >
          <span className="shelf-pending__art" aria-hidden="true">
            <IonIcon icon={bookOutline} />
          </span>
          <span className="track-row__meta">
            <span className="track-row__title">{p.Title}</span>
            <span className="track-row__artist book-row__meta">
              <span className="book-row__meta-text">
                {p.Author ? `${p.Author} · ` : ''}
                {pendingMeta(p)}
              </span>
            </span>
          </span>
          <button
            type="button"
            className="book-row__more"
            data-testid="shelf-pending-remove"
            aria-label={PENDING_COPY.remove(p.Title)}
            title="Not coming after all"
            disabled={busy}
            onClick={() => remove(p)}
          >
            <IonIcon icon={closeOutline} />
          </button>
        </div>
      ))}
    </section>
  );
}
