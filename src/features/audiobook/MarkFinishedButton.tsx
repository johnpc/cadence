import { IonIcon } from '@ionic/react';
import { checkmarkDoneCircle, checkmarkDoneCircleOutline } from 'ionicons/icons';
import { useFinishedToggle } from './useFinishedToggle';
import type { Book } from './groupBooks';
import './markFinishedButton.css';

/** A "mark as finished" toggle for a whole book (every part played on
 * Jellyfin). Finished books read "Finished", leave Continue listening, and
 * can be hidden with the Hide finished chip; tapping again marks it unfinished. */
export function MarkFinishedButton({ book, size = 24 }: { book: Book; size?: number }) {
  const { finished, toggle, busy } = useFinishedToggle(book);
  return (
    <button
      type="button"
      className={finished ? 'finished-btn finished-btn--on' : 'finished-btn'}
      style={{ fontSize: size }}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        toggle();
      }}
      disabled={busy}
      data-testid="book-finished-toggle"
      aria-pressed={finished}
      aria-label={finished ? 'Mark as unfinished' : 'Mark as finished'}
    >
      <IonIcon icon={finished ? checkmarkDoneCircle : checkmarkDoneCircleOutline} />
    </button>
  );
}
