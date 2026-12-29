import { IonIcon } from '@ionic/react';
import { addCircleOutline, checkmarkCircle } from 'ionicons/icons';
import type { Book } from '../audiobook/groupBooks';
import { SHELF_COPY } from '../audiobook/audiobookCopy';
import { useShelfToggle } from './useBookShelf';
import '../audiobook/markFinishedButton.css';

/** The one bookshelf control: a "+" that puts the book on your bookshelf, a lit
 * check once it is there (tap again to take it off). Lives in a book page's
 * action row and, with `named`, inline on a catalog row — where the label
 * carries the title so a screen reader hears WHICH book it adds. */
export function ShelfToggleButton({
  book,
  size = 24,
  named = false,
  testId = 'book-shelf-toggle',
}: {
  book: Pick<Book, 'id' | 'title'>;
  size?: number;
  /** Put the book's title in the accessible name (a row among many rows). */
  named?: boolean;
  testId?: string;
}) {
  const { shelved, toggle, busy } = useShelfToggle(book);
  const label = named
    ? shelved
      ? SHELF_COPY.remove(book.title)
      : SHELF_COPY.add(book.title)
    : shelved
      ? 'Remove from your bookshelf'
      : 'Add to your bookshelf';
  return (
    <button
      type="button"
      className={shelved ? 'finished-btn finished-btn--on' : 'finished-btn'}
      style={{ fontSize: size }}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        toggle();
      }}
      disabled={busy}
      data-testid={testId}
      aria-pressed={shelved}
      aria-label={label}
      title={shelved ? 'On your bookshelf' : 'Add to your bookshelf'}
    >
      <IonIcon icon={shelved ? checkmarkCircle : addCircleOutline} />
    </button>
  );
}
