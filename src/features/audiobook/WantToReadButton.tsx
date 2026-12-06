import { IonIcon } from '@ionic/react';
import { bookmark, bookmarkOutline } from 'ionicons/icons';
import { useLikeToggle } from '../library/useLikeToggle';
import type { Book } from './groupBooks';
import './markFinishedButton.css';

/** The bookmark: shortlists the book under "Want to read" (the chip of the same
 * name shows only shortlisted books). It is the book's Jellyfin favorite under
 * a book-shaped name — the same offline-safe toggle as the heart elsewhere, so
 * a book hearted in another client is already on the list. */
export function WantToReadButton({ book, size = 24 }: { book: Book; size?: number }) {
  const { liked, toggle, busy } = useLikeToggle(book.book);
  return (
    <button
      type="button"
      className={liked ? 'finished-btn finished-btn--on' : 'finished-btn'}
      style={{ fontSize: size }}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        toggle();
      }}
      disabled={busy}
      data-testid="book-wanted-toggle"
      aria-pressed={liked}
      aria-label={liked ? 'Remove from Want to read' : 'Add to Want to read'}
    >
      <IonIcon icon={liked ? bookmark : bookmarkOutline} />
    </button>
  );
}
