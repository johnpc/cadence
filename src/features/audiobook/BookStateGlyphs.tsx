import { IonIcon } from '@ionic/react';
import { bookmark, star } from 'ionicons/icons';
import { DownloadBadge } from '../downloads/DownloadBadge';
import type { CollectionState } from '../downloads/useDownloadCollection';

/** The small state marks at the end of a book row's meta line: the user's star
 * rating ("★ 4") when rated, a bookmark when the book is on Want to read, and
 * the download badge (saved / downloading %). Finished and progress are already
 * words in the line. Renders nothing when there is nothing to say, so the line
 * keeps its room. */
export function BookStateGlyphs({
  wanted,
  downloadState,
  downloadFraction,
  rating = 0,
}: {
  wanted: boolean;
  /** The user's stars (0 = unrated). */
  rating?: number;
  downloadState: CollectionState;
  downloadFraction: number;
}) {
  const badge =
    downloadState === 'downloaded' || downloadState === 'downloading' ? downloadState : 'none';
  if (!wanted && badge === 'none' && rating === 0) return null;
  return (
    <span className="book-row__glyphs" data-testid="book-state-glyphs">
      {rating > 0 && (
        <span
          className="book-row__glyph book-row__rating"
          data-testid="book-rating-glyph"
          role="img"
          aria-label={`Your rating: ${rating} of 5`}
          title="Your rating"
        >
          <IonIcon icon={star} aria-hidden="true" />
          {rating}
        </span>
      )}
      {wanted && (
        <span
          className="book-row__glyph"
          data-testid="book-wanted-glyph"
          aria-label="On your Want to read list"
          title="Want to read"
        >
          <IonIcon icon={bookmark} aria-hidden="true" />
        </span>
      )}
      <DownloadBadge status={badge} fraction={downloadFraction} />
    </span>
  );
}
