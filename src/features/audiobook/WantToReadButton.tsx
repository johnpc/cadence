import { IonIcon } from '@ionic/react';
import { bookmark, bookmarkOutline } from 'ionicons/icons';
import { useWantToReadToggle } from './useWantToReadToggle';
import type { Book } from './groupBooks';
import './markFinishedButton.css';

/** A bookmark toggle: shortlists the book under "Want to read" (the chip of the
 * same name shows only shortlisted books). */
export function WantToReadButton({ book, size = 24 }: { book: Book; size?: number }) {
  const { wanted, toggle, busy } = useWantToReadToggle(book);
  return (
    <button
      type="button"
      className={wanted ? 'finished-btn finished-btn--on' : 'finished-btn'}
      style={{ fontSize: size }}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        toggle();
      }}
      disabled={busy}
      data-testid="book-wanted-toggle"
      aria-pressed={wanted}
      aria-label={wanted ? 'Remove from Want to read' : 'Add to Want to read'}
    >
      <IonIcon icon={wanted ? bookmark : bookmarkOutline} />
    </button>
  );
}
