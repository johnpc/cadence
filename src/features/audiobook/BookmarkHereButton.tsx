import { IonIcon } from '@ionic/react';
import { pinOutline } from 'ionicons/icons';
import type { Book } from './groupBooks';
import { useCaptureBookmark } from './useCaptureBookmark';
import './markFinishedButton.css';

/** The book page's bookmark button, in the header's action row: marks the
 * moment being heard — so it only appears while THIS book is playing and the
 * server keeps bookmarks. Same chrome as the Want to read / finished buttons; a
 * PIN, not a ribbon — the ribbon beside it is Want to read, and two ribbons in
 * one row read as one control. */
export function BookmarkHereButton({ book, size = 24 }: { book: Book; size?: number }) {
  const capture = useCaptureBookmark(book);
  if (!capture) return null;
  return (
    <button
      type="button"
      className="finished-btn"
      style={{ fontSize: size }}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        capture();
      }}
      data-testid="book-bookmark-here"
      aria-label="Bookmark this moment"
      title="Bookmark this moment"
    >
      <IonIcon icon={pinOutline} />
    </button>
  );
}
